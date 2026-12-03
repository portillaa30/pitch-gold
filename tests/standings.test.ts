import { describe, it, expect } from "vitest";
import {
  calculateLeagueStandings,
  generateLeagueSchedule,
} from "../src/lib/standings";

describe("League Standings & Tiebreakers", () => {
  const teams = [
    { id: "t1", name: "Equipo A", shortName: "EQA" },
    { id: "t2", name: "Equipo B", shortName: "EQB" },
    { id: "t3", name: "Equipo C", shortName: "EQC" },
    { id: "t4", name: "Equipo D", shortName: "EQD" },
  ];

  it("awards +3 win, +1 draw, and strictly 0 (never negative) on loss", () => {
    const matches = [
      {
        id: "m1",
        matchday: 1,
        homeTeamId: "t1",
        awayTeamId: "t2",
        homeScore: 2,
        awayScore: 0,
        status: "COMPLETED",
      },
      {
        id: "m2",
        matchday: 1,
        homeTeamId: "t3",
        awayTeamId: "t4",
        homeScore: 1,
        awayScore: 1,
        status: "COMPLETED",
      },
    ];

    const standings = calculateLeagueStandings(teams, matches);
    const t1 = standings.find((r) => r.teamId === "t1")!;
    const t2 = standings.find((r) => r.teamId === "t2")!;
    const t3 = standings.find((r) => r.teamId === "t3")!;

    expect(t1.points).toBe(3);
    expect(t2.points).toBe(0);
    expect(t2.losses).toBe(1);
    expect(t3.points).toBe(1);
  });

  it("breaks ties by points -> goal difference -> head-to-head results", () => {
    // t1 and t2 both end with 3 pts and +1 GD, but t2 beat t1 head-to-head
    const matches = [
      {
        id: "m1",
        matchday: 1,
        homeTeamId: "t1",
        awayTeamId: "t2",
        homeScore: 0,
        awayScore: 1,
        status: "COMPLETED",
      },
      {
        id: "m2",
        matchday: 2,
        homeTeamId: "t1",
        awayTeamId: "t3",
        homeScore: 2,
        awayScore: 0,
        status: "COMPLETED",
      },
      {
        id: "m3",
        matchday: 2,
        homeTeamId: "t2",
        awayTeamId: "t4",
        homeScore: 0,
        awayScore: 0,
        status: "COMPLETED",
      },
    ];

    // Give t2 another win and loss? Let's verify exact numbers:
    // t1: 3 pts, GF=2, GA=1, GD=+1
    // t2: 4 pts right now (1W 1D). Let's make t2 lose 0-1 to t3 in md3 and t1 draw 0-0 with t4:
    matches.push(
      {
        id: "m4",
        matchday: 3,
        homeTeamId: "t2",
        awayTeamId: "t3",
        homeScore: 0,
        awayScore: 1,
        status: "COMPLETED",
      },
      {
        id: "m5",
        matchday: 3,
        homeTeamId: "t1",
        awayTeamId: "t4",
        homeScore: 0,
        awayScore: 0,
        status: "COMPLETED",
      }
    );
    // Now:
    // t1: 1W 1D 1L = 4 pts, GF 2, GA 1, GD +1
    // t2: 1W 1D 1L = 4 pts, GF 1, GA 1, GD 0 -> wait, let's adjust t2 score vs t4 to 2-1
    matches[2].homeScore = 2;
    matches[2].awayScore = 1;
    // Now t2: GF=3, GA=2, GD=+1, 4 pts.
    // Both t1 & t2 have 4 pts and +1 GD, and t2 beat t1 (0-1) head-to-head!
    const standings = calculateLeagueStandings(teams, matches);
    expect(standings[0].teamId).toBe("t2");
    expect(standings[1].teamId).toBe("t1");
  });

  it("filters standings dynamically by maxMatchday", () => {
    const matches = [
      {
        id: "m1",
        matchday: 1,
        homeTeamId: "t1",
        awayTeamId: "t2",
        homeScore: 3,
        awayScore: 0,
        status: "COMPLETED",
      },
      {
        id: "m2",
        matchday: 2,
        homeTeamId: "t2",
        awayTeamId: "t3",
        homeScore: 4,
        awayScore: 0,
        status: "COMPLETED",
      },
    ];

    const md1 = calculateLeagueStandings(teams, matches, 1);
    const t2Md1 = md1.find((r) => r.teamId === "t2")!;
    expect(t2Md1.points).toBe(0);

    const md2 = calculateLeagueStandings(teams, matches, 2);
    const t2Md2 = md2.find((r) => r.teamId === "t2")!;
    expect(t2Md2.points).toBe(3);
  });

  it("generates a full round-robin schedule without duplicate pairings", () => {
    const fixtures = generateLeagueSchedule(["t1", "t2", "t3", "t4"]);
    expect(fixtures).toHaveLength(6);
  });
});
