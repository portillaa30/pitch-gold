import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, handleApiError, RbacError } from "@/lib/auth";
import { generateLeagueSchedule } from "@/lib/standings";
import { generateKnockoutBracket } from "@/lib/knockout";
import type { BracketSize } from "@/lib/types";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["ORGANIZER"]);
    const { id } = await context.params;

    const tournament = await prisma.tournament.findUnique({
      where: { id },
      include: {
        teams: { orderBy: { seed: "asc" } },
        matches: true,
      },
    });

    if (!tournament) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    if (tournament.organizerId !== user.id) {
      throw new RbacError(
        "Solo el organizador creador puede generar el calendario.",
        403
      );
    }

    if (tournament.matches.length > 0) {
      return NextResponse.json(
        { error: "Este torneo ya tiene partidos generados." },
        { status: 400 }
      );
    }

    const teamIds = tournament.teams.map((t) => t.teamId);
    if (teamIds.length < 2) {
      return NextResponse.json(
        {
          error:
            "Se necesitan al menos 2 equipos inscritos para generar el calendario.",
        },
        { status: 400 }
      );
    }

    if (tournament.format === "LEAGUE") {
      const fixtures = generateLeagueSchedule(teamIds);
      await prisma.$transaction([
        prisma.match.createMany({
          data: fixtures.map((f) => ({
            tournamentId: tournament.id,
            matchday: f.matchday,
            roundName: f.roundName,
            homeTeamId: f.homeTeamId,
            awayTeamId: f.awayTeamId,
            status: "SCHEDULED",
          })),
        }),
        prisma.tournament.update({
          where: { id: tournament.id },
          data: { status: "ACTIVE" },
        }),
      ]);

      return NextResponse.json({ created: fixtures.length });
    }

    // KNOCKOUT bracket generation (16, 32, or 64)
    const bracketSize = (tournament.bracketSize ?? 16) as BracketSize;
    const blueprint = generateKnockoutBracket(teamIds, bracketSize);

    // Create matches from final backward so nextMatchId is known immediately
    const sortedDesc = [...blueprint].sort((a, b) => b.matchday - a.matchday);
    const tempToDbId = new Map<string, string>();

    await prisma.$transaction(async (tx) => {
      for (const m of sortedDesc) {
        const nextMatchId = m.nextTempId
          ? tempToDbId.get(m.nextTempId) ?? null
          : null;
        const created = await tx.match.create({
          data: {
            tournamentId: tournament.id,
            matchday: m.matchday,
            roundName: m.roundName,
            bracketSlot: m.bracketSlot,
            homeTeamId: m.homeTeamId,
            awayTeamId: m.awayTeamId,
            winnerTeamId: m.winnerTeamId,
            status: m.status,
            nextMatchId,
            nextMatchSlot: m.nextMatchSlot,
          },
        });
        tempToDbId.set(m.tempId, created.id);
      }

      await tx.tournament.update({
        where: { id: tournament.id },
        data: { status: "ACTIVE" },
      });
    });

    return NextResponse.json({ created: blueprint.length });
  } catch (err) {
    return handleApiError(err);
  }
}
