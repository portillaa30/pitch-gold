import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, handleApiError } from "@/lib/auth";
import { createTeamSchema } from "@/lib/validators";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const mine = searchParams.get("mine") === "true";

  let coachId: string | undefined;
  if (mine) {
    try {
      const user = await requireAuth(["COACH"]);
      coachId = user.id;
    } catch (err) {
      return handleApiError(err);
    }
  }

  const teams = await prisma.team.findMany({
    where: {
      ...(coachId ? { coachId } : {}),
      ...(q
        ? { OR: [{ name: { contains: q } }, { shortName: { contains: q } }] }
        : {}),
    },
    include: {
      coach: { select: { id: true, name: true } },
      _count: { select: { players: true, tournamentEntries: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ teams });
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["COACH"]);
    const body = await req.json();
    const parsed = createTeamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Datos de equipo inválidos." },
        { status: 400 }
      );
    }

    const existing = await prisma.team.findUnique({
      where: { name: parsed.data.name },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Ya existe un equipo con ese nombre." },
        { status: 409 }
      );
    }

    const team = await prisma.team.create({
      data: {
        name: parsed.data.name,
        shortName: parsed.data.shortName.toUpperCase(),
        primaryColor: parsed.data.primaryColor,
        logoUrl: parsed.data.logoUrl || null,
        startingLineupSize: parsed.data.startingLineupSize,
        coachId: user.id,
      },
      include: {
        coach: { select: { id: true, name: true } },
        _count: { select: { players: true } },
      },
    });

    return NextResponse.json({ team }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
