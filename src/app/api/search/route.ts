import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { aggregatePlayerMatchStats } from "@/lib/stats";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();

  if (!q) {
    const [teams, players, tournaments] = await Promise.all([
      prisma.team.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: { _count: { select: { players: true } } },
      }),
      prisma.player.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: { team: true, matchStats: true },
      }),
      prisma.tournament.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: { _count: { select: { teams: true, matches: true } } },
      }),
    ]);

    return NextResponse.json({
      teams: teams.map((t) => ({
        id: t.id,
        name: t.name,
        shortName: t.shortName,
        primaryColor: t.primaryColor,
        startingLineupSize: t.startingLineupSize,
        playerCount: t._count.players,
      })),
      players: players.map((p) => ({
        id: p.id,
        name: p.name,
        position: p.position,
        age: p.age,
        photoUrl: p.photoUrl,
        teamName: p.team.name,
        teamId: p.team.id,
        stats: aggregatePlayerMatchStats(p.matchStats),
      })),
      tournaments: tournaments.map((tr) => ({
        id: tr.id,
        name: tr.name,
        format: tr.format,
        pitchFormat: tr.pitchFormat,
        status: tr.status,
        teamCount: tr._count.teams,
      })),
    });
  }

  const [teams, players, tournaments] = await Promise.all([
    prisma.team.findMany({
      where: {
        OR: [{ name: { contains: q } }, { shortName: { contains: q } }],
      },
      take: 10,
      include: { _count: { select: { players: true } } },
    }),
    prisma.player.findMany({
      where: {
        OR: [{ name: { contains: q } }, { position: { contains: q } }],
      },
      take: 10,
      include: { team: true, matchStats: true },
    }),
    prisma.tournament.findMany({
      where: { name: { contains: q } },
      take: 10,
      include: { _count: { select: { teams: true, matches: true } } },
    }),
  ]);

  return NextResponse.json({
    teams: teams.map((t) => ({
      id: t.id,
      name: t.name,
      shortName: t.shortName,
      primaryColor: t.primaryColor,
      startingLineupSize: t.startingLineupSize,
      playerCount: t._count.players,
    })),
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      position: p.position,
      age: p.age,
      photoUrl: p.photoUrl,
      teamName: p.team.name,
      teamId: p.team.id,
      stats: aggregatePlayerMatchStats(p.matchStats),
    })),
    tournaments: tournaments.map((tr) => ({
      id: tr.id,
      name: tr.name,
      format: tr.format,
      pitchFormat: tr.pitchFormat,
      status: tr.status,
      teamCount: tr._count.teams,
    })),
  });
}
