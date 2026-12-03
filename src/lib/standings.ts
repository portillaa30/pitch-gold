export interface StandingsTeamInput {
  id: string;
  name: string;
  shortName: string;
  primaryColor?: string;
}

export interface StandingsMatchInput {
  id: string;
  matchday: number;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: string;
}

export interface StandingRow {
  position: number;
  teamId: string;
  teamName: string;
  shortName: string;
  primaryColor: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: Array<"G" | "E" | "P">;
}

interface MiniStats {
  points: number;
  gd: number;
  gf: number;
}

function computeHeadToHeadMap(
  groupIds: Set<string>,
  matches: StandingsMatchInput[]
): Map<string, MiniStats> {
  const map = new Map<string, MiniStats>();
  for (const id of groupIds) {
    map.set(id, { points: 0, gd: 0, gf: 0 });
  }

  for (const m of matches) {
    if (
      m.status !== "COMPLETED" ||
      !m.homeTeamId ||
      !m.awayTeamId ||
      m.homeScore === null ||
      m.awayScore === null
    ) {
      continue;
    }
    if (!groupIds.has(m.homeTeamId) || !groupIds.has(m.awayTeamId)) {
      continue;
    }

    const home = map.get(m.homeTeamId)!;
    const away = map.get(m.awayTeamId)!;

    home.gf += m.homeScore;
    home.gd += m.homeScore - m.awayScore;
    away.gf += m.awayScore;
    away.gd += m.awayScore - m.homeScore;

    if (m.homeScore > m.awayScore) {
      home.points += 3;
      // Loss awards 0 points (never negative)
      away.points += 0;
    } else if (m.homeScore < m.awayScore) {
      away.points += 3;
      home.points += 0;
    } else {
      home.points += 1;
      away.points += 1;
    }
  }

  return map;
}

/**
 * Calculates league standings up to an optional maxMatchday.
 * Scoring: Win = +3, Draw = +1, Loss = 0 (no negative deductions).
 * Tiebreakers:
 *   1) Total points
 *   2) Goal difference (diferencia de gol)
 *   3) Head-to-head results (duelos directos) between tied teams
 */
export function calculateLeagueStandings(
  teams: StandingsTeamInput[],
  matches: StandingsMatchInput[],
  maxMatchday?: number
): StandingRow[] {
  const rowsMap = new Map<string, StandingRow>();

  for (const t of teams) {
    rowsMap.set(t.id, {
      position: 0,
      teamId: t.id,
      teamName: t.name,
      shortName: t.shortName,
      primaryColor: t.primaryColor ?? "#FACC15",
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      form: [],
    });
  }

  const relevantMatches = matches
    .filter((m) => {
      if (m.status !== "COMPLETED") return false;
      if (!m.homeTeamId || !m.awayTeamId) return false;
      if (m.homeScore === null || m.awayScore === null) return false;
      if (maxMatchday !== undefined && m.matchday > maxMatchday) return false;
      return true;
    })
    .sort((a, b) => a.matchday - b.matchday);

  for (const m of relevantMatches) {
    const home = rowsMap.get(m.homeTeamId!);
    const away = rowsMap.get(m.awayTeamId!);
    if (!home || !away) continue;

    const hs = m.homeScore!;
    const as = m.awayScore!;

    home.played += 1;
    away.played += 1;
    home.goalsFor += hs;
    home.goalsAgainst += as;
    away.goalsFor += as;
    away.goalsAgainst += hs;

    if (hs > as) {
      home.wins += 1;
      home.points += 3;
      home.form.push("G");

      away.losses += 1;
      away.points += 0; // Explicitly 0 points for a loss
      away.form.push("P");
    } else if (hs < as) {
      away.wins += 1;
      away.points += 3;
      away.form.push("G");

      home.losses += 1;
      home.points += 0; // Explicitly 0 points for a loss
      home.form.push("P");
    } else {
      home.draws += 1;
      away.draws += 1;
      home.points += 1;
      away.points += 1;
      home.form.push("E");
      away.form.push("E");
    }
  }

  for (const row of rowsMap.values()) {
    row.goalDifference = row.goalsFor - row.goalsAgainst;
    if (row.form.length > 5) {
      row.form = row.form.slice(-5);
    }
  }

  // Group by (points, goalDifference) before applying head-to-head tiebreaker
  const rows = Array.from(rowsMap.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) {
      return b.goalDifference - a.goalDifference;
    }
    return 0;
  });

  const finalSorted: StandingRow[] = [];
  let i = 0;
  while (i < rows.length) {
    let j = i + 1;
    while (
      j < rows.length &&
      rows[j].points === rows[i].points &&
      rows[j].goalDifference === rows[i].goalDifference
    ) {
      j++;
    }

    const bucket = rows.slice(i, j);
    if (bucket.length > 1) {
      const groupIds = new Set(bucket.map((r) => r.teamId));
      const h2h = computeHeadToHeadMap(groupIds, relevantMatches);
      bucket.sort((a, b) => {
        const ha = h2h.get(a.teamId)!;
        const hb = h2h.get(b.teamId)!;
        if (hb.points !== ha.points) return hb.points - ha.points;
        if (hb.gd !== ha.gd) return hb.gd - ha.gd;
        if (hb.gf !== ha.gf) return hb.gf - ha.gf;
        if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return a.teamName.localeCompare(b.teamName, "es");
      });
    }

    finalSorted.push(...bucket);
    i = j;
  }

  return finalSorted.map((row, idx) => ({
    ...row,
    position: idx + 1,
  }));
}

export interface GeneratedFixture {
  matchday: number;
  roundName: string;
  homeTeamId: string;
  awayTeamId: string;
}

/**
 * Generates a single round-robin league schedule using the circle method.
 */
export function generateLeagueSchedule(teamIds: string[]): GeneratedFixture[] {
  if (teamIds.length < 2) return [];

  const list: Array<string | null> = [...teamIds];
  if (list.length % 2 !== 0) {
    list.push(null); // Bye slot
  }

  const n = list.length;
  const totalRounds = n - 1;
  const fixtures: GeneratedFixture[] = [];

  const rotating = list.slice(1);
  const fixed = list[0];

  for (let round = 0; round < totalRounds; round++) {
    const roundTeams = [fixed, ...rotating];
    const matchday = round + 1;

    for (let idx = 0; idx < n / 2; idx++) {
      const t1 = roundTeams[idx];
      const t2 = roundTeams[n - 1 - idx];
      if (t1 && t2) {
        const swap = round % 2 === 1 && idx === 0;
        fixtures.push({
          matchday,
          roundName: `Jornada ${matchday}`,
          homeTeamId: swap ? t2 : t1,
          awayTeamId: swap ? t1 : t2,
        });
      }
    }

    // Rotate clockwise
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  return fixtures;
}
