import { prisma } from "./prisma";
import { calculateLeagueStandings } from "./standings";
import type { AggregatedPlayerStats } from "./types";

export function aggregatePlayerMatchStats(
  stats: Array<{
    goals: number;
    assists: number;
    fouls: number;
    offsides: number;
    yellowCards: number;
    redCards: number;
  }>
): AggregatedPlayerStats {
  return stats.reduce<AggregatedPlayerStats>(
    (acc, s) => ({
      matchesPlayed: acc.matchesPlayed + 1,
      goals: acc.goals + s.goals,
      assists: acc.assists + s.assists,
      fouls: acc.fouls + s.fouls,
      offsides: acc.offsides + s.offsides,
      yellowCards: acc.yellowCards + s.yellowCards,
      redCards: acc.redCards + s.redCards,
    }),
    {
      matchesPlayed: 0,
      goals: 0,
      assists: 0,
      fouls: 0,
      offsides: 0,
      yellowCards: 0,
      redCards: 0,
    }
  );
}

/**
 * Re-evaluates a tournament's status and championTeamId based on its duration
 * (endDate) and match completion state.
 */
export async function syncTournamentCompletionAndChampion(tournamentId: string) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      teams: { include: { team: true } },
      matches: true,
    },
  });

  if (!tournament) return null;

  const now = new Date();
  const durationExpired = now >= tournament.endDate;
  const hasMatches = tournament.matches.length > 0;
  const allMatchesCompleted =
    hasMatches && tournament.matches.every((m) => m.status === "COMPLETED");

  let championTeamId: string | null = tournament.championTeamId;
  let status = tournament.status;

  if (status === "COMPLETED" || durationExpired || allMatchesCompleted) {
    if (durationExpired || allMatchesCompleted) {
      status = "COMPLETED";
    }

    if (status === "COMPLETED") {
      if (tournament.format === "LEAGUE") {
        const standings = calculateLeagueStandings(
          tournament.teams.map((tt) => tt.team),
          tournament.matches
        );
        championTeamId = standings[0]?.teamId ?? null;
      } else {
        // KNOCKOUT: winner of the final match (highest matchday)
        const finalMatch = [...tournament.matches].sort(
          (a, b) => b.matchday - a.matchday
        )[0];
        championTeamId = finalMatch?.winnerTeamId ?? null;
      }
    }
  } else if (hasMatches && status === "UPCOMING") {
    status = "ACTIVE";
  }

  if (
    status !== tournament.status ||
    championTeamId !== tournament.championTeamId
  ) {
    return prisma.tournament.update({
      where: { id: tournamentId },
      data: { status, championTeamId },
    });
  }

  return tournament;
}
