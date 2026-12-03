import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, handleApiError, RbacError } from "@/lib/auth";
import { updateMatchResultSchema } from "@/lib/validators";
import { resolveKnockoutTie } from "@/lib/knockout";
import { syncTournamentCompletionAndChampion } from "@/lib/stats";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const match = await prisma.match.findUnique({
    where: { id },
    include: {
      tournament: {
        include: { organizer: { select: { id: true, name: true } } },
      },
      homeTeam: {
        include: {
          coach: { select: { id: true, name: true } },
          players: { orderBy: [{ position: "asc" }, { name: "asc" }] },
        },
      },
      awayTeam: {
        include: {
          coach: { select: { id: true, name: true } },
          players: { orderBy: [{ position: "asc" }, { name: "asc" }] },
        },
      },
      winnerTeam: true,
      lineups: {
        include: {
          submittedBy: { select: { id: true, name: true } },
        },
      },
      playerStats: {
        include: { player: true },
      },
    },
  });

  if (!match) {
    return NextResponse.json(
      { error: "Partido no encontrado." },
      { status: 404 }
    );
  }

  return NextResponse.json({ match });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["ORGANIZER"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateMatchResultSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Datos del resultado inválidos.",
        },
        { status: 400 }
      );
    }

    const match = await prisma.match.findUnique({
      where: { id },
      include: { tournament: true },
    });

    if (!match) {
      return NextResponse.json(
        { error: "Partido no encontrado." },
        { status: 404 }
      );
    }

    if (match.tournament.organizerId !== user.id) {
      throw new RbacError(
        "Solo el organizador del torneo puede registrar marcadores y estadísticas.",
        403
      );
    }

    if (!match.homeTeamId || !match.awayTeamId) {
      return NextResponse.json(
        { error: "Aún faltan equipos definidos en este cruce." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let status: "SCHEDULED" | "LEG1_COMPLETED" | "COMPLETED" = "COMPLETED";
    let winnerTeamId: string | null = null;

    if (match.tournament.format === "LEAGUE") {
      status = "COMPLETED";
      if (data.homeScore > data.awayScore) winnerTeamId = match.homeTeamId;
      else if (data.awayScore > data.homeScore) winnerTeamId = match.awayTeamId;
      else winnerTeamId = null;
    } else {
      const resolution = resolveKnockoutTie({
        isTwoLegged: match.tournament.isTwoLegged,
        homeTeamId: match.homeTeamId,
        awayTeamId: match.awayTeamId,
        homeScore: data.homeScore,
        awayScore: data.awayScore,
        leg2HomeScore: data.leg2HomeScore,
        leg2AwayScore: data.leg2AwayScore,
        decidedByPenalties: data.decidedByPenalties,
        homePenalties: data.homePenalties,
        awayPenalties: data.awayPenalties,
      });
      status = resolution.status;
      winnerTeamId = resolution.winnerTeamId;
    }

    await prisma.$transaction(async (tx) => {
      await tx.match.update({
        where: { id: match.id },
        data: {
          homeScore: data.homeScore,
          awayScore: data.awayScore,
          leg2HomeScore: data.leg2HomeScore ?? null,
          leg2AwayScore: data.leg2AwayScore ?? null,
          decidedByPenalties: data.decidedByPenalties,
          homePenalties: data.decidedByPenalties
            ? data.homePenalties ?? null
            : null,
          awayPenalties: data.decidedByPenalties
            ? data.awayPenalties ?? null
            : null,
          status,
          winnerTeamId,
        },
      });

      // Advance knockout winner to next round
      if (
        match.tournament.format === "KNOCKOUT" &&
        status === "COMPLETED" &&
        winnerTeamId &&
        match.nextMatchId &&
        match.nextMatchSlot
      ) {
        await tx.match.update({
          where: { id: match.nextMatchId },
          data:
            match.nextMatchSlot === "HOME"
              ? { homeTeamId: winnerTeamId }
              : { awayTeamId: winnerTeamId },
        });
      }

      // Upsert per-player match statistics
      if (data.playerStats && data.playerStats.length > 0) {
        for (const ps of data.playerStats) {
          await tx.playerMatchStat.upsert({
            where: {
              matchId_playerId: {
                matchId: match.id,
                playerId: ps.playerId,
              },
            },
            update: {
              goals: ps.goals,
              assists: ps.assists,
              fouls: ps.fouls,
              offsides: ps.offsides,
              yellowCards: ps.yellowCards,
              redCards: ps.redCards,
            },
            create: {
              matchId: match.id,
              playerId: ps.playerId,
              goals: ps.goals,
              assists: ps.assists,
              fouls: ps.fouls,
              offsides: ps.offsides,
              yellowCards: ps.yellowCards,
              redCards: ps.redCards,
            },
          });
        }
      }
    });

    await syncTournamentCompletionAndChampion(match.tournamentId);

    const updatedMatch = await prisma.match.findUnique({
      where: { id: match.id },
      include: {
        homeTeam: true,
        awayTeam: true,
        winnerTeam: true,
        playerStats: { include: { player: true } },
      },
    });

    return NextResponse.json({ match: updatedMatch });
  } catch (err) {
    return handleApiError(err);
  }
}
