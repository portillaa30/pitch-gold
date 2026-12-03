import { describe, it, expect } from "vitest";
import {
  generateKnockoutBracket,
  resolveKnockoutTie,
} from "../src/lib/knockout";

describe("Knockout Bracket & Penalty Shootout Engine", () => {
  it("generates brackets of size 16, 32, and 64 with proper links", () => {
    for (const size of [16, 32, 64] as const) {
      const teamIds = Array.from({ length: size }, (_, i) => `team-${i + 1}`);
      const matches = generateKnockoutBracket(teamIds, size);
      expect(matches).toHaveLength(size - 1);
      const finalMatch = matches.find((m) => m.roundName === "Final");
      expect(finalMatch).toBeDefined();
      expect(finalMatch?.nextTempId).toBeNull();
    }
  });

  it("resolves two-legged ties accurately including penalty shootouts on aggregate draw", () => {
    // Leg 1: A hosts B -> 2-1 (A leads 2-1)
    // Leg 2: B hosts A -> 2-1 (B wins 2-1 at home, aggregate 3-3)
    // Penalties: A wins 4-2
    const result = resolveKnockoutTie({
      isTwoLegged: true,
      homeTeamId: "team-a",
      awayTeamId: "team-b",
      homeScore: 2,
      awayScore: 1,
      leg2HomeScore: 2,
      leg2AwayScore: 1,
      decidedByPenalties: true,
      homePenalties: 4,
      awayPenalties: 2,
    });

    expect(result.status).toBe("COMPLETED");
    expect(result.aggregateHome).toBe(3);
    expect(result.aggregateAway).toBe(3);
    expect(result.winnerTeamId).toBe("team-a");
  });

  it("rejects tied knockout results without a penalty shootout winner", () => {
    expect(() =>
      resolveKnockoutTie({
        isTwoLegged: false,
        homeTeamId: "team-a",
        awayTeamId: "team-b",
        homeScore: 1,
        awayScore: 1,
        decidedByPenalties: false,
      })
    ).toThrow();
  });
});
