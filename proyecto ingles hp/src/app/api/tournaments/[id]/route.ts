import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, handleApiError, RbacError } from "@/lib/auth";
import { calculateLeagueStandings } from "@/lib/standings";
import { syncTournamentCompletionAndChampion } from "@/lib/stats";
import { updateTournamentDurationSchema } from "@/lib/validators";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const maxMatchdayParam = searchParams.get("maxMatchday");
  const maxMatchday =
    maxMatchdayParam !== null && maxMatchdayParam !== ""
      ? Number(maxMatchdayParam)
      : undefined;

  await syncTournamentCompletionAndChampion(id);

  const tournament = await prisma.tournament.findUnique({
    where: { id },
    include: {
      organizer: { select: { id: true, name: true } },
      championTeam: {
        select: { id: true, name: true, shortName: true, primaryColor: true },
      },
      teams: {
        include: {
          team: {
            include: { _count: { select: { players: true } } },
          },
        },
        orderBy: { seed: "asc" },
      },
      matches: {
        include: {
          homeTeam: true,
          awayTeam: true,
          winnerTeam: true,
          lineups: { select: { teamId: true } },
        },
        orderBy: [{ matchday: "asc" }, { bracketSlot: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!tournament) {
    return NextResponse.json(
      { error: "Torneo no encontrado." },
      { status: 404 }
    );
  }

  const standings =
    tournament.format === "LEAGUE"
      ? calculateLeagueStandings(
          tournament.teams.map((tt) => tt.team),
          tournament.matches,
          Number.isFinite(maxMatchday) ? maxMatchday : undefined
        )
      : [];

  const maxAvailableMatchday = tournament.matches.reduce(
    (max, m) => Math.max(max, m.matchday),
    0
  );

  return NextResponse.json({
    tournament,
    standings,
    maxAvailableMatchday,
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["ORGANIZER"]);
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.tournament.findUnique({
      where: { id },
      include: { teams: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Torneo no encontrado." },
        { status: 404 }
      );
    }

    if (existing.organizerId !== user.id) {
      throw new RbacError(
        "Solo el organizador creador puede modificar este torneo.",
        403
      );
    }

    // Optional action: enroll existing teams into the tournament
    if (Array.isArray(body.addTeamIds) && body.addTeamIds.length > 0) {
      const currentCount = existing.teams.length;
      const existingIds = new Set(existing.teams.map((t) => t.teamId));
      const newIds = (body.addTeamIds as string[]).filter(
        (tid) => !existingIds.has(tid)
      );

      if (
        existing.format === "KNOCKOUT" &&
        existing.bracketSize &&
        currentCount + newIds.length > existing.bracketSize
      ) {
        return NextResponse.json(
          {
            error: `El cuadro permite máximo ${existing.bracketSize} equipos.`,
          },
          { status: 400 }
        );
      }

      if (newIds.length > 0) {
        await prisma.tournamentTeam.createMany({
          data: newIds.map((teamId, i) => ({
            tournamentId: id,
            teamId,
            seed: currentCount + i + 1,
          })),
        });
      }
    }

    if (body.durationDays !== undefined || body.status !== undefined) {
      const parsed = updateTournamentDurationSchema.safeParse({
        durationDays: body.durationDays ?? existing.durationDays,
        startDate: body.startDate,
        status: body.status,
      });

      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ?? "Duración o estado inválido.",
          },
          { status: 400 }
        );
      }

      const startDate = parsed.data.startDate
        ? new Date(parsed.data.startDate)
        : existing.startDate;
      const endDate = new Date(
        startDate.getTime() + parsed.data.durationDays * 24 * 60 * 60 * 1000
      );

      await prisma.tournament.update({
        where: { id },
        data: {
          durationDays: parsed.data.durationDays,
          startDate,
          endDate,
          ...(parsed.data.status ? { status: parsed.data.status } : {}),
        },
      });
    }

    await syncTournamentCompletionAndChampion(id);

    const updated = await prisma.tournament.findUnique({
      where: { id },
      include: {
        championTeam: true,
        teams: { include: { team: true } },
      },
    });

    return NextResponse.json({ tournament: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
