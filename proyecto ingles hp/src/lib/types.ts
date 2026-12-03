export type UserRole = "COACH" | "ORGANIZER";

export type TournamentFormat = "LEAGUE" | "KNOCKOUT";
export type PitchFormat = 5 | 7 | 11;
export type BracketSize = 16 | 32 | 64;
export type TournamentStatus = "UPCOMING" | "ACTIVE" | "COMPLETED";
export type MatchStatus = "SCHEDULED" | "LEG1_COMPLETED" | "COMPLETED";
export type FavoriteEntityType = "TEAM" | "PLAYER" | "TOURNAMENT";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface LineupPlayerPosition {
  playerId: string;
  role: "STARTER" | "BENCH";
  x: number; // 0..100 (% width on pitch)
  y: number; // 0..100 (% height on pitch)
}

export interface AggregatedPlayerStats {
  matchesPlayed: number;
  goals: number;
  assists: number;
  fouls: number;
  offsides: number;
  yellowCards: number;
  redCards: number;
}
