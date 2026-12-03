import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, handleApiError, RbacError } from "@/lib/auth";
import { createPlayerSchema } from "@/lib/validators";
import { aggregatePlayerMatchStats } from "@/lib/stats";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const teamId = searchParams.get("teamId") ?? undefined;
  const position = searchParams.get("position") ?? undefined;

  const players = await prisma.player.findMany({
    where: {
      ...(teamId ? { teamId } : {}),
      ...(position ? { position } : {}),
      ...(q
        ? { OR: [{ name: { contains: q } }, { position: { contains: q } }] }
        : {}),
    },
    include: {
      team: { select: { id: true, name: true, shortName: true, primaryColor: true } },
      matchStats: true,
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      age: p.age,
      position: p.position,
      shirtNumber: p.shirtNumber,
      photoUrl: p.photoUrl,
      teamId: p.teamId,
      team: p.team,
      stats: aggregatePlayerMatchStats(p.matchStats),
    })),
  });
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["COACH"]);
    const body = await req.json();
    const parsed = createPlayerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos del jugador inválidos." },
        { status: 400 }
      );
    }

    const team = await prisma.team.findUnique({
      where: { id: parsed.data.teamId },
    });
    if (!team) {
      return NextResponse.json(
        { error: "El equipo seleccionado no existe." },
        { status: 404 }
      );
    }
    if (team.coachId !== user.id) {
      throw new RbacError(
        "Solo puedes inscribir jugadores en tus propios equipos.",
        403
      );
    }

    // Notice: startingLineupSize (5/7/11) does NOT limit total squad roster size.
    const player = await prisma.player.create({
      data: {
        name: parsed.data.name,
        age: parsed.data.age,
        position: parsed.data.position,
        shirtNumber: parsed.data.shirtNumber ?? null,
        photoUrl: parsed.data.photoUrl || null,
        teamId: parsed.data.teamId,
      },
    });

    return NextResponse.json({ player }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
