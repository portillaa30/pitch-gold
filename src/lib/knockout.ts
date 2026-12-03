import type { BracketSize } from "./types";

export interface KnockoutMatchBlueprint {
  tempId: string;
  matchday: number; // Round index: 1 = first round, ..., final
  roundName: string;
  bracketSlot: number;
  homeTeamId: string | null;
  awayTeamId: string | null;
  nextTempId: string | null;
  nextMatchSlot: "HOME" | "AWAY" | null;
  status: "SCHEDULED" | "COMPLETED";
  winnerTeamId: string | null;
}

export function getKnockoutRoundName(teamsInRound: number): string {
  switch (teamsInRound) {
    case 64:
      return "Treintaidosavos de Final";
    case 32:
      return "Dieciseisavos de Final";
    case 16:
      return "Octavos de Final";
    case 8:
      return "Cuartos de Final";
    case 4:
      return "Semifinal";
    case 2:
      return "Final";
    default:
      return `Ronda de ${teamsInRound}`;
  }
}

/**
 * Generates a full single-elimination bracket tree for 16, 32, or 64 teams.
 * Any missing slots below bracketSize become BYEs so seeded teams auto-advance.
 */
export function generateKnockoutBracket(
  teamIds: string[],
  bracketSize: BracketSize
): KnockoutMatchBlueprint[] {
  const totalRounds = Math.log2(bracketSize);
  const allMatches: KnockoutMatchBlueprint[] = [];
  const rounds: KnockoutMatchBlueprint[][] = [];

  for (let r = 1; r <= totalRounds; r++) {
    const teamsInRound = bracketSize / Math.pow(2, r - 1);
    const matchCount = teamsInRound / 2;
    const roundName = getKnockoutRoundName(teamsInRound);
    const roundMatches: KnockoutMatchBlueprint[] = [];

    for (let slot = 0; slot < matchCount; slot++) {
      roundMatches.push({
        tempId: `r${r}-m${slot}`,
        matchday: r,
        roundName,
        bracketSlot: slot,
        homeTeamId: null,
        awayTeamId: null,
        nextTempId: null,
        nextMatchSlot: null,
        status: "SCHEDULED",
        winnerTeamId: null,
      });
    }
    rounds.push(roundMatches);
  }

  // Link each match to its next-round target
  for (let r = 0; r < rounds.length - 1; r++) {
    const currentRound = rounds[r];
    const nextRound = rounds[r + 1];
    for (let i = 0; i < currentRound.length; i++) {
      const targetMatch = nextRound[Math.floor(i / 2)];
      currentRound[i].nextTempId = targetMatch.tempId;
      currentRound[i].nextMatchSlot = i % 2 === 0 ? "HOME" : "AWAY";
    }
  }

  // Seed teams into Round 1 (standard distribution to keep initial byes balanced)
  const round1 = rounds[0];
  const padded: Array<string | null> = new Array(bracketSize).fill(null);
  for (let i = 0; i < Math.min(teamIds.length, bracketSize); i++) {
    // Interleave across halves so byes don't collide unnecessarily
    const half = i % 2 === 0 ? i / 2 : bracketSize / 2 + Math.floor(i / 2);
    padded[half] = teamIds[i];
  }

  for (let slot = 0; slot < round1.length; slot++) {
    const m = round1[slot];
    m.homeTeamId = padded[slot * 2];
    m.awayTeamId = padded[slot * 2 + 1];

    // Auto-advance solo teams against a BYE
    if (m.homeTeamId && !m.awayTeamId) {
      m.status = "COMPLETED";
      m.winnerTeamId = m.homeTeamId;
    } else if (!m.homeTeamId && m.awayTeamId) {
      m.status = "COMPLETED";
      m.winnerTeamId = m.awayTeamId;
    }

    if (m.winnerTeamId && m.nextTempId) {
      const nextMatch = rounds[1].find((nm) => nm.tempId === m.nextTempId);
      if (nextMatch) {
        if (m.nextMatchSlot === "HOME") nextMatch.homeTeamId = m.winnerTeamId;
        else nextMatch.awayTeamId = m.winnerTeamId;
      }
    }
  }

  for (const round of rounds) {
    allMatches.push(...round);
  }

  return allMatches;
}

export interface KnockoutResolutionInput {
  isTwoLegged: boolean;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  leg2HomeScore?: number | null;
  leg2AwayScore?: number | null;
  decidedByPenalties: boolean;
  homePenalties?: number | null;
  awayPenalties?: number | null;
}

export interface KnockoutResolutionResult {
  status: "LEG1_COMPLETED" | "COMPLETED";
  winnerTeamId: string | null;
  aggregateHome: number;
  aggregateAway: number;
}

/**
 * Resolves a knockout match (single leg or two-legged tie with penalty shootout).
 * For two-legged ties:
 *   Leg 1: homeTeam hosts awayTeam -> homeScore : awayScore
 *   Leg 2: awayTeam hosts homeTeam -> leg2HomeScore : leg2AwayScore
 *   Aggregate: homeTeam = homeScore + leg2AwayScore, awayTeam = awayScore + leg2HomeScore
 */
export function resolveKnockoutTie(
  input: KnockoutResolutionInput
): KnockoutResolutionResult {
  if (!input.isTwoLegged) {
    if (input.homeScore > input.awayScore) {
      return {
        status: "COMPLETED",
        winnerTeamId: input.homeTeamId,
        aggregateHome: input.homeScore,
        aggregateAway: input.awayScore,
      };
    }
    if (input.awayScore > input.homeScore) {
      return {
        status: "COMPLETED",
        winnerTeamId: input.awayTeamId,
        aggregateHome: input.homeScore,
        aggregateAway: input.awayScore,
      };
    }

    // Tied after regular play -> must decide by penalties
    if (
      !input.decidedByPenalties ||
      input.homePenalties === null ||
      input.homePenalties === undefined ||
      input.awayPenalties === null ||
      input.awayPenalties === undefined
    ) {
      throw new Error(
        "El partido terminó empatado. Debes registrar la tanda de penaltis para definir al ganador."
      );
    }
    if (input.homePenalties === input.awayPenalties) {
      throw new Error(
        "La tanda de penaltis no puede terminar empatada. Ingresa un ganador."
      );
    }

    return {
      status: "COMPLETED",
      winnerTeamId:
        input.homePenalties > input.awayPenalties
          ? input.homeTeamId
          : input.awayTeamId,
      aggregateHome: input.homeScore,
      aggregateAway: input.awayScore,
    };
  }

  // Two-legged tie (ida y vuelta)
  const hasLeg2 =
    input.leg2HomeScore !== null &&
    input.leg2HomeScore !== undefined &&
    input.leg2AwayScore !== null &&
    input.leg2AwayScore !== undefined;

  if (!hasLeg2) {
    return {
      status: "LEG1_COMPLETED",
      winnerTeamId: null,
      aggregateHome: input.homeScore,
      aggregateAway: input.awayScore,
    };
  }

  // Leg 2 is hosted by awayTeam, so homeTeam's goals in leg 2 are leg2AwayScore
  const aggregateHome = input.homeScore + input.leg2AwayScore!;
  const aggregateAway = input.awayScore + input.leg2HomeScore!;

  if (aggregateHome > aggregateAway) {
    return {
      status: "COMPLETED",
      winnerTeamId: input.homeTeamId,
      aggregateHome,
      aggregateAway,
    };
  }
  if (aggregateAway > aggregateHome) {
    return {
      status: "COMPLETED",
      winnerTeamId: input.awayTeamId,
      aggregateHome,
      aggregateAway,
    };
  }

  if (
    !input.decidedByPenalties ||
    input.homePenalties === null ||
    input.homePenalties === undefined ||
    input.awayPenalties === null ||
    input.awayPenalties === undefined
  ) {
    throw new Error(
      "El marcador global está empatado. Registra la tanda de penaltis para definir al clasificado."
    );
  }
  if (input.homePenalties === input.awayPenalties) {
    throw new Error(
      "La tanda de penaltis no puede terminar empatada. Ingresa un ganador."
    );
  }

  return {
    status: "COMPLETED",
    winnerTeamId:
      input.homePenalties > input.awayPenalties
        ? input.homeTeamId
        : input.awayTeamId,
    aggregateHome,
    aggregateAway,
  };
}
