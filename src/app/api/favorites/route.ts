import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, requireAuth, handleApiError } from "@/lib/auth";
import { toggleFavoriteSchema } from "@/lib/validators";
import { aggregatePlayerMatchStats } from "@/lib/stats";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({
      teams: [],
      players: [],
      tournaments: [],
      ids: { teams: [], players: [], tournaments: [] },
    });
  }

  const favorites = await prisma.userFavorite.findMany({
    where: { userId: user.id },
    include: {
      team: { include: { _count: { select: { players: true } } } },
      player: { include: { team: true, matchStats: true } },
      tournament: {
        include: {
          championTeam: true,
          matches: { select: { status: true } },
          _count: { select: { teams: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const teams = favorites
    .filter((f) => f.entityType === "TEAM" && f.team)
    .map((f) => ({
      id: f.team!.id,
      name: f.team!.name,
      shortName: f.team!.shortName,
      primaryColor: f.team!.primaryColor,
      startingLineupSize: f.team!.startingLineupSize,
      playerCount: f.team!._count.players,
    }));

  const players = favorites
    .filter((f) => f.entityType === "PLAYER" && f.player)
    .map((f) => ({
      id: f.player!.id,
      name: f.player!.name,
      position: f.player!.position,
      age: f.player!.age,
      photoUrl: f.player!.photoUrl,
      teamId: f.player!.team.id,
      teamName: f.player!.team.name,
      stats: aggregatePlayerMatchStats(f.player!.matchStats),
    }));

  const tournaments = favorites
    .filter((f) => f.entityType === "TOURNAMENT" && f.tournament)
    .map((f) => {
      const tr = f.tournament!;
      const totalMatches = tr.matches.length;
      const completedMatches = tr.matches.filter(
        (m) => m.status === "COMPLETED"
      ).length;
      return {
        id: tr.id,
        name: tr.name,
        format: tr.format,
        pitchFormat: tr.pitchFormat,
        status: tr.status,
        durationDays: tr.durationDays,
        startDate: tr.startDate,
        endDate: tr.endDate,
        teamCount: tr._count.teams,
        totalMatches,
        completedMatches,
        championName: tr.championTeam?.name ?? null,
      };
    });

  return NextResponse.json({
    teams,
    players,
    tournaments,
    ids: {
      teams: teams.map((t) => t.id),
      players: players.map((p) => p.id),
      tournaments: tournaments.map((tr) => tr.id),
    },
  });
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const parsed = toggleFavoriteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos de favorito inválidos." },
        { status: 400 }
      );
    }

    const { entityType, entityId } = parsed.data;

    if (entityType === "TEAM") {
      const existing = await prisma.userFavorite.findUnique({
        where: { userId_teamId: { userId: user.id, teamId: entityId } },
      });
      if (existing) {
        await prisma.userFavorite.delete({ where: { id: existing.id } });
        return NextResponse.json({ following: false });
      }
      await prisma.userFavorite.create({
        data: { userId: user.id, entityType: "TEAM", teamId: entityId },
      });
      return NextResponse.json({ following: true });
    }

    if (entityType === "PLAYER") {
      const existing = await prisma.userFavorite.findUnique({
        where: { userId_playerId: { userId: user.id, playerId: entityId } },
      });
      if (existing) {
        await prisma.userFavorite.delete({ where: { id: existing.id } });
        return NextResponse.json({ following: false });
      }
      await prisma.userFavorite.create({
        data: { userId: user.id, entityType: "PLAYER", playerId: entityId },
      });
      return NextResponse.json({ following: true });
    }

    const existing = await prisma.userFavorite.findUnique({
      where: {
        userId_tournamentId: { userId: user.id, tournamentId: entityId },
      },
    });
    if (existing) {
      await prisma.userFavorite.delete({ where: { id: existing.id } });
      return NextResponse.json({ following: false });
    }
    await prisma.userFavorite.create({
      data: {
        userId: user.id,
        entityType: "TOURNAMENT",
        tournamentId: entityId,
      },
    });
    return NextResponse.json({ following: true });
  } catch (err) {
    return handleApiError(err);
  }
}
