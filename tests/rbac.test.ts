import { describe, it, expect } from "vitest";
import { checkRoleAccess, RbacError } from "../src/lib/auth";
import { submitLineupSchema } from "../src/lib/validators";

describe("RBAC & Lineup Validation", () => {
  it("blocks unauthenticated users and mismatched roles", () => {
    expect(() => checkRoleAccess(null, ["ORGANIZER"])).toThrow(RbacError);
    expect(() =>
      checkRoleAccess(
        { id: "u1", email: "c@test.com", name: "Coach", role: "COACH" },
        ["ORGANIZER"]
      )
    ).toThrow(RbacError);

    const allowed = checkRoleAccess(
      { id: "u2", email: "o@test.com", name: "Org", role: "ORGANIZER" },
      ["ORGANIZER"]
    );
    expect(allowed.role).toBe("ORGANIZER");
  });

  it("validates lineup payload coordinates and starter/bench roles", () => {
    const parsed = submitLineupSchema.safeParse({
      teamId: "team-1",
      formation: "7v7",
      positions: [
        { playerId: "p1", role: "STARTER", x: 50, y: 85 },
        { playerId: "p2", role: "BENCH", x: 50, y: 50 },
      ],
    });
    expect(parsed.success).toBe(true);
  });
});
