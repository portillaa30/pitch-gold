import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { aggregatePlayerMatchStats } from "@/lib/stats";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const player = await prisma.player.findUnique({
    where: { id },
    include: {
      team: {
        include: { coach: { select: { id: true, name: true } } },
      },
      matchStats: {
        include: {
          match: {
            include: {
              tournament: true,
              homeTeam: true,
              awayTeam: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!player) {
    return NextResponse.json(
      { error: "Jugador no encontrado." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    player: {
      id: player.id,
      name: player.name,
      age: player.age,
      position: player.position,
      shirtNumber: player.shirtNumber,
      photoUrl: player.photoUrl,
      team: player.team,
      stats: aggregatePlayerMatchStats(player.matchStats),
      matchHistory: player.matchStats.map((ms) => ({
        id: ms.id,
        matchId: ms.matchId,
        tournamentName: ms.match.tournament.name,
        roundName: ms.match.roundName,
        homeTeam: ms.match.homeTeam?.name ?? "Por definir",
        awayTeam: ms.match.awayTeam?.name ?? "Por definir",
        homeScore: ms.match.homeScore,
        awayScore: ms.match.awayScore,
        goals: ms.goals,
        assists: ms.assists,
        fouls: ms.fouls,
        offsides: ms.offsides,
        yellowCards: ms.yellowCards,
        redCards: ms.redCards,
      })),
    },
  });
}
