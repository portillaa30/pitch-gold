import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { aggregatePlayerMatchStats } from "@/lib/stats";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const team = await prisma.team.findUnique({
    where: { id },
    include: {
      coach: { select: { id: true, name: true, email: true } },
      players: {
        include: { matchStats: true },
        orderBy: [{ position: "asc" }, { name: "asc" }],
      },
      tournamentEntries: {
        include: { tournament: true },
      },
      homeMatches: {
        include: {
          homeTeam: true,
          awayTeam: true,
          tournament: true,
        },
        orderBy: { matchday: "asc" },
      },
      awayMatches: {
        include: {
          homeTeam: true,
          awayTeam: true,
          tournament: true,
        },
        orderBy: { matchday: "asc" },
      },
    },
  });

  if (!team) {
    return NextResponse.json(
      { error: "Equipo no encontrado." },
      { status: 404 }
    );
  }

  const players = team.players.map((p) => ({
    id: p.id,
    name: p.name,
    age: p.age,
    position: p.position,
    shirtNumber: p.shirtNumber,
    photoUrl: p.photoUrl,
    teamId: p.teamId,
    stats: aggregatePlayerMatchStats(p.matchStats),
  }));

  const matches = [...team.homeMatches, ...team.awayMatches].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );

  return NextResponse.json({
    team: {
      id: team.id,
      name: team.name,
      shortName: team.shortName,
      primaryColor: team.primaryColor,
      logoUrl: team.logoUrl,
      startingLineupSize: team.startingLineupSize,
      coach: team.coach,
      players,
      tournaments: team.tournamentEntries.map((te) => te.tournament),
      matches,
    },
  });
}
