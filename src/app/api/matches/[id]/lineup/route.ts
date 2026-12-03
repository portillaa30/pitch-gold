import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, handleApiError, RbacError } from "@/lib/auth";
import { submitLineupSchema } from "@/lib/validators";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["COACH"]);
    const { id: matchId } = await context.params;
    const body = await req.json();

    const parsed = submitLineupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Alineación con formato inválido.",
        },
        { status: 400 }
      );
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        tournament: true,
        lineups: true,
      },
    });

    if (!match) {
      return NextResponse.json(
        { error: "Partido no encontrado." },
        { status: 404 }
      );
    }

    const { teamId, formation, positions } = parsed.data;
    if (teamId !== match.homeTeamId && teamId !== match.awayTeamId) {
      return NextResponse.json(
        { error: "Este equipo no participa en este partido." },
        { status: 400 }
      );
    }

    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: { players: { select: { id: true } } },
    });

    if (!team) {
      return NextResponse.json(
        { error: "Equipo no encontrado." },
        { status: 404 }
      );
    }

    if (team.coachId !== user.id) {
      throw new RbacError(
        "Solo puedes cargar la alineación de un equipo que diriges.",
        403
      );
    }

    const starters = positions.filter((p) => p.role === "STARTER");
    if (starters.length === 0) {
      return NextResponse.json(
        { error: "Debes colocar al menos 1 titular en la cancha." },
        { status: 400 }
      );
    }

    if (starters.length > team.startingLineupSize) {
      return NextResponse.json(
        {
          error: `Tu equipo admite un máximo de ${team.startingLineupSize} titulares en cancha.`,
        },
        { status: 400 }
      );
    }

    const validPlayerIds = new Set(team.players.map((p) => p.id));
    for (const pos of positions) {
      if (!validPlayerIds.has(pos.playerId)) {
        return NextResponse.json(
          { error: "Todos los jugadores deben pertenecer al equipo." },
          { status: 400 }
        );
      }
    }

    const lineup = await prisma.lineup.upsert({
      where: {
        matchId_teamId: { matchId, teamId },
      },
      update: {
        formation: formation ?? null,
        positionsJson: JSON.stringify(positions),
        submittedById: user.id,
        submittedAt: new Date(),
      },
      create: {
        matchId,
        teamId,
        submittedById: user.id,
        formation: formation ?? null,
        positionsJson: JSON.stringify(positions),
      },
    });

    const otherTeamId =
      teamId === match.homeTeamId ? match.awayTeamId : match.homeTeamId;
    const otherSubmitted = match.lineups.some(
      (l) => l.teamId === otherTeamId
    );

    return NextResponse.json({
      lineup,
      bothReady: otherSubmitted,
      message:
        "Alineación subida exitosamente, espera a que el otro equipo suba la suya",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
