import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, handleApiError } from "@/lib/auth";
import { createTournamentSchema } from "@/lib/validators";
import { syncTournamentCompletionAndChampion } from "@/lib/stats";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const mine = searchParams.get("mine") === "true";

  let organizerId: string | undefined;
  if (mine) {
    try {
      const user = await requireAuth(["ORGANIZER"]);
      organizerId = user.id;
    } catch (err) {
      return handleApiError(err);
    }
  }

  const tournaments = await prisma.tournament.findMany({
    where: {
      ...(organizerId ? { organizerId } : {}),
      ...(q ? { name: { contains: q } } : {}),
    },
    include: {
      organizer: { select: { id: true, name: true } },
      championTeam: {
        select: { id: true, name: true, shortName: true, primaryColor: true },
      },
      matches: { select: { id: true, status: true } },
      _count: { select: { teams: true, matches: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Sync any expired duration tournaments lazily
  for (const t of tournaments) {
    if (t.status !== "COMPLETED" && new Date() >= t.endDate) {
      await syncTournamentCompletionAndChampion(t.id);
    }
  }

  const refreshed = await prisma.tournament.findMany({
    where: {
      ...(organizerId ? { organizerId } : {}),
      ...(q ? { name: { contains: q } } : {}),
    },
    include: {
      organizer: { select: { id: true, name: true } },
      championTeam: {
        select: { id: true, name: true, shortName: true, primaryColor: true },
      },
      matches: { select: { id: true, status: true } },
      _count: { select: { teams: true, matches: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    tournaments: refreshed.map((t) => ({
      ...t,
      completedMatches: t.matches.filter((m) => m.status === "COMPLETED").length,
      totalMatches: t.matches.length,
    })),
  });
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["ORGANIZER"]);
    const body = await req.json();
    const parsed = createTournamentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Datos del torneo inválidos.",
        },
        { status: 400 }
      );
    }

    const startDate = new Date(parsed.data.startDate);
    if (Number.isNaN(startDate.getTime())) {
      return NextResponse.json(
        { error: "Fecha de inicio inválida." },
        { status: 400 }
      );
    }

    const endDate = new Date(
      startDate.getTime() + parsed.data.durationDays * 24 * 60 * 60 * 1000
    );

    const uniqueTeamIds = Array.from(new Set(parsed.data.teamIds));
    if (
      parsed.data.format === "KNOCKOUT" &&
      parsed.data.bracketSize &&
      uniqueTeamIds.length > parsed.data.bracketSize
    ) {
      return NextResponse.json(
        {
          error: `No puedes inscribir más de ${parsed.data.bracketSize} equipos en este cuadro.`,
        },
        { status: 400 }
      );
    }

    const tournament = await prisma.tournament.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description || null,
        format: parsed.data.format,
        pitchFormat: parsed.data.pitchFormat,
        bracketSize:
          parsed.data.format === "KNOCKOUT"
            ? parsed.data.bracketSize ?? 16
            : null,
        isTwoLegged:
          parsed.data.format === "KNOCKOUT" ? parsed.data.isTwoLegged : false,
        durationDays: parsed.data.durationDays,
        startDate,
        endDate,
        status: "UPCOMING",
        organizerId: user.id,
        teams: {
          create: uniqueTeamIds.map((teamId, index) => ({
            teamId,
            seed: index + 1,
          })),
        },
      },
      include: {
        teams: { include: { team: true } },
      },
    });

    return NextResponse.json({ tournament }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
