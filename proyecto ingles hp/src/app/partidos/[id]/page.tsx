"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Trophy, CheckCircle2, Save } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { LineupBuilder, type LineupPlayerInfo } from "@/components/LineupBuilder";
import type { LineupPlayerPosition } from "@/lib/types";

interface MatchDetailPayload {
  id: string;
  tournamentId: string;
  matchday: number;
  roundName: string | null;
  status: string;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  leg2HomeScore: number | null;
  leg2AwayScore: number | null;
  decidedByPenalties: boolean;
  homePenalties: number | null;
  awayPenalties: number | null;
  winnerTeamId: string | null;
  tournament: {
    id: string;
    name: string;
    format: "LEAGUE" | "KNOCKOUT";
    pitchFormat: number;
    isTwoLegged: boolean;
    organizerId: string;
  };
  homeTeam: {
    id: string;
    name: string;
    shortName: string;
    primaryColor: string;
    startingLineupSize: number;
    coachId: string;
    players: LineupPlayerInfo[];
  } | null;
  awayTeam: {
    id: string;
    name: string;
    shortName: string;
    primaryColor: string;
    startingLineupSize: number;
    coachId: string;
    players: LineupPlayerInfo[];
  } | null;
  lineups: Array<{
    id: string;
    teamId: string;
    positionsJson: string;
  }>;
  playerStats: Array<{
    playerId: string;
    goals: number;
    assists: number;
    fouls: number;
    offsides: number;
    yellowCards: number;
    redCards: number;
  }>;
}

interface StatDraft {
  goals: number;
  assists: number;
  fouls: number;
  offsides: number;
  yellowCards: number;
  redCards: number;
}

export default function MatchCenterPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { user } = useAuth();

  const [match, setMatch] = useState<MatchDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);

  // Organizer score & stats form state
  const [homeScore, setHomeScore] = useState<number>(0);
  const [awayScore, setAwayScore] = useState<number>(0);
  const [leg2HomeScore, setLeg2HomeScore] = useState<string>("");
  const [leg2AwayScore, setLeg2AwayScore] = useState<string>("");
  const [decidedByPenalties, setDecidedByPenalties] = useState(false);
  const [homePenalties, setHomePenalties] = useState<number>(0);
  const [awayPenalties, setAwayPenalties] = useState<number>(0);
  const [playerStatMap, setPlayerStatMap] = useState<Record<string, StatDraft>>(
    {}
  );
  const [savingResult, setSavingResult] = useState(false);
  const [resultFeedback, setResultFeedback] = useState<string | null>(null);
  const [resultError, setResultError] = useState<string | null>(null);

  const loadMatch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/matches/${matchId}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        const m: MatchDetailPayload = json.match;
        setMatch(m);
        setHomeScore(m.homeScore ?? 0);
        setAwayScore(m.awayScore ?? 0);
        setLeg2HomeScore(
          m.leg2HomeScore !== null && m.leg2HomeScore !== undefined
            ? String(m.leg2HomeScore)
            : ""
        );
        setLeg2AwayScore(
          m.leg2AwayScore !== null && m.leg2AwayScore !== undefined
            ? String(m.leg2AwayScore)
            : ""
        );
        setDecidedByPenalties(m.decidedByPenalties);
        setHomePenalties(m.homePenalties ?? 0);
        setAwayPenalties(m.awayPenalties ?? 0);

        const initialStats: Record<string, StatDraft> = {};
        const allPlayers = [
          ...(m.homeTeam?.players ?? []),
          ...(m.awayTeam?.players ?? []),
        ];
        for (const p of allPlayers) {
          const found = m.playerStats.find((ps) => ps.playerId === p.id);
          initialStats[p.id] = {
            goals: found?.goals ?? 0,
            assists: found?.assists ?? 0,
            fouls: found?.fouls ?? 0,
            offsides: found?.offsides ?? 0,
            yellowCards: found?.yellowCards ?? 0,
            redCards: found?.redCards ?? 0,
          };
        }
        setPlayerStatMap(initialStats);
      }
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadMatch();
  }, [loadMatch]);

  if (loading && !match) {
    return (
      <div className="py-16 text-center text-sm text-neutral-400">
        Cargando centro de partido...
      </div>
    );
  }

  if (!match) {
    return (
      <div className="py-16 text-center text-sm text-neutral-400">
        Partido no encontrado.
      </div>
    );
  }

  const isOrganizerOwner =
    user?.role === "ORGANIZER" && user.id === match.tournament.organizerId;
  const canEditHome =
    user?.role === "COACH" &&
    Boolean(match.homeTeam) &&
    match.homeTeam!.coachId === user.id;
  const canEditAway =
    user?.role === "COACH" &&
    Boolean(match.awayTeam) &&
    match.awayTeam!.coachId === user.id;

  const homeLineupRecord = match.lineups.find(
    (l) => l.teamId === match.homeTeamId
  );
  const awayLineupRecord = match.lineups.find(
    (l) => l.teamId === match.awayTeamId
  );

  const parsePositions = (raw?: string): LineupPlayerPosition[] | null => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as LineupPlayerPosition[];
    } catch {
      return null;
    }
  };

  function updateStatField(
    playerId: string,
    field: keyof StatDraft,
    value: number
  ) {
    setPlayerStatMap((prev) => ({
      ...prev,
      [playerId]: {
        ...(prev[playerId] ?? {
          goals: 0,
          assists: 0,
          fouls: 0,
          offsides: 0,
          yellowCards: 0,
          redCards: 0,
        }),
        [field]: Math.max(0, value),
      },
    }));
  }

  async function handleSaveResult(e: React.FormEvent) {
    e.preventDefault();
    setSavingResult(true);
    setResultFeedback(null);
    setResultError(null);

    try {
      const playerStats = Object.entries(playerStatMap).map(
        ([playerId, s]) => ({
          playerId,
          ...s,
        })
      );

      const payload = {
        homeScore,
        awayScore,
        leg2HomeScore: leg2HomeScore !== "" ? Number(leg2HomeScore) : null,
        leg2AwayScore: leg2AwayScore !== "" ? Number(leg2AwayScore) : null,
        decidedByPenalties,
        homePenalties: decidedByPenalties ? homePenalties : null,
        awayPenalties: decidedByPenalties ? awayPenalties : null,
        playerStats,
      };

      const res = await fetch(`/api/matches/${matchId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setResultError(json.error ?? "No se pudo guardar el resultado.");
        return;
      }

      setResultFeedback(
        "Marcador y estadísticas individuales guardados correctamente."
      );
      await loadMatch();
    } catch {
      setResultError("Error de conexión al guardar.");
    } finally {
      setSavingResult(false);
    }
  }

  const allMatchPlayers = [
    ...(match.homeTeam?.players.map((p) => ({
      ...p,
      teamLabel: match.homeTeam!.shortName,
    })) ?? []),
    ...(match.awayTeam?.players.map((p) => ({
      ...p,
      teamLabel: match.awayTeam!.shortName,
    })) ?? []),
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <Link
          href={`/torneos/${match.tournamentId}`}
          className="inline-flex items-center gap-2 text-xs font-bold text-neutral-400 hover:text-[#FACC15]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Volver a {match.tournament.name}</span>
        </Link>
        <span className="rounded-lg bg-[#FACC15]/15 px-3 py-1 text-xs font-bold text-[#FACC15]">
          {match.roundName ?? `Jornada ${match.matchday}`} ·{" "}
          {match.tournament.pitchFormat}v{match.tournament.pitchFormat}
        </span>
      </div>

      {/* Scoreboard */}
      <section className="rounded-3xl border border-[#262626] bg-[#141414] p-6 sm:p-8">
        <div className="grid grid-cols-3 items-center gap-4 text-center">
          <div>
            <Link
              href={match.homeTeam ? `/equipos/${match.homeTeam.id}` : "#"}
              className="text-lg sm:text-2xl font-black text-white hover:text-[#FACC15]"
            >
              {match.homeTeam?.name ?? "Por definir"}
            </Link>
            <p className="mt-1 text-xs text-neutral-400">Local</p>
          </div>

          <div className="space-y-1">
            <div className="inline-flex items-center gap-3 rounded-2xl border border-[#262626] bg-[#0A0A0A] px-5 py-3 text-2xl sm:text-4xl font-black text-[#FACC15] tabular-nums">
              <span>{match.homeScore ?? "-"}</span>
              <span className="text-neutral-600">:</span>
              <span>{match.awayScore ?? "-"}</span>
            </div>
            {match.tournament.isTwoLegged && match.leg2HomeScore !== null && (
              <p className="text-xs text-neutral-300">
                Vuelta ({match.awayTeam?.shortName} vs{" "}
                {match.homeTeam?.shortName}): {match.leg2HomeScore} -{" "}
                {match.leg2AwayScore}
              </p>
            )}
            {match.decidedByPenalties && (
              <p className="text-xs font-bold text-[#FACC15]">
                Penaltis: {match.homePenalties} - {match.awayPenalties}
              </p>
            )}
          </div>

          <div>
            <Link
              href={match.awayTeam ? `/equipos/${match.awayTeam.id}` : "#"}
              className="text-lg sm:text-2xl font-black text-white hover:text-[#FACC15]"
            >
              {match.awayTeam?.name ?? "Por definir"}
            </Link>
            <p className="mt-1 text-xs text-neutral-400">Visitante</p>
          </div>
        </div>
      </section>

      {/* Interactive Pitch Lineups (both teams) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold text-white">
            Alineaciones en cancha
          </h2>
          <p className="text-xs text-neutral-400">
            Cada técnico debe cargar su alineación de titulares en cancha más
            su banco de suplentes.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {match.homeTeam ? (
            <LineupBuilder
              matchId={match.id}
              teamId={match.homeTeam.id}
              teamName={match.homeTeam.name}
              teamColor={match.homeTeam.primaryColor}
              startingLineupSize={match.homeTeam.startingLineupSize}
              players={match.homeTeam.players}
              initialPositions={parsePositions(homeLineupRecord?.positionsJson)}
              canEdit={canEditHome}
              opponentHasLineup={Boolean(awayLineupRecord)}
              onSaved={loadMatch}
            />
          ) : (
            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-6 text-center text-sm text-neutral-400">
              No hay alineación cargada
            </div>
          )}

          {match.awayTeam ? (
            <LineupBuilder
              matchId={match.id}
              teamId={match.awayTeam.id}
              teamName={match.awayTeam.name}
              teamColor={match.awayTeam.primaryColor}
              startingLineupSize={match.awayTeam.startingLineupSize}
              players={match.awayTeam.players}
              initialPositions={parsePositions(awayLineupRecord?.positionsJson)}
              canEdit={canEditAway}
              opponentHasLineup={Boolean(homeLineupRecord)}
              onSaved={loadMatch}
            />
          ) : (
            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-6 text-center text-sm text-neutral-400">
              No hay alineación cargada
            </div>
          )}
        </div>
      </section>

      {/* Organizer Result & Player Stats Form */}
      {isOrganizerOwner && match.homeTeam && match.awayTeam && (
        <section className="rounded-2xl border border-[#FACC15]/40 bg-[#141414] p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#FACC15]" />
            <h2 className="text-lg font-extrabold text-white">
              Registrar marcador y estadísticas de jugadores (Organizador)
            </h2>
          </div>

          {resultFeedback && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>{resultFeedback}</span>
            </div>
          )}
          {resultError && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-300">
              {resultError}
            </div>
          )}

          <form onSubmit={handleSaveResult} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Goles {match.homeTeam.shortName}{" "}
                  {match.tournament.isTwoLegged ? "(Ida)" : ""}
                </label>
                <input
                  type="number"
                  min={0}
                  value={homeScore}
                  onChange={(e) => setHomeScore(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Goles {match.awayTeam.shortName}{" "}
                  {match.tournament.isTwoLegged ? "(Ida)" : ""}
                </label>
                <input
                  type="number"
                  min={0}
                  value={awayScore}
                  onChange={(e) => setAwayScore(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold text-white"
                />
              </div>

              {match.tournament.format === "KNOCKOUT" &&
                match.tournament.isTwoLegged && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-neutral-300 mb-1">
                        Vuelta: {match.awayTeam.shortName} (Local)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="Pendiente"
                        value={leg2HomeScore}
                        onChange={(e) => setLeg2HomeScore(e.target.value)}
                        className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-neutral-300 mb-1">
                        Vuelta: {match.homeTeam.shortName} (Visita)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="Pendiente"
                        value={leg2AwayScore}
                        onChange={(e) => setLeg2AwayScore(e.target.value)}
                        className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold text-white"
                      />
                    </div>
                  </>
                )}
            </div>

            {match.tournament.format === "KNOCKOUT" && (
              <div className="rounded-xl border border-[#262626] bg-[#0A0A0A] p-4 space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#FACC15] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={decidedByPenalties}
                    onChange={(e) => setDecidedByPenalties(e.target.checked)}
                    className="accent-[#FACC15]"
                  />
                  <span>Definido por tanda de penaltis</span>
                </label>

                {decidedByPenalties && (
                  <div className="grid grid-cols-2 gap-4 max-w-sm">
                    <div>
                      <label className="block text-[11px] font-bold text-neutral-300 mb-1">
                        Penaltis {match.homeTeam.shortName}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={homePenalties}
                        onChange={(e) =>
                          setHomePenalties(Number(e.target.value))
                        }
                        className="w-full rounded-lg border border-[#262626] bg-[#141414] px-3 py-1.5 text-sm font-bold text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-neutral-300 mb-1">
                        Penaltis {match.awayTeam.shortName}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={awayPenalties}
                        onChange={(e) =>
                          setAwayPenalties(Number(e.target.value))
                        }
                        className="w-full rounded-lg border border-[#262626] bg-[#141414] px-3 py-1.5 text-sm font-bold text-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Individual Player Stats Table */}
            <div className="overflow-x-auto rounded-xl border border-[#262626]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0A0A0A] text-[10px] uppercase tracking-wider text-neutral-400">
                  <tr>
                    <th className="px-3 py-2.5">Jugador</th>
                    <th className="px-2 py-2.5 text-center text-[#FACC15]">
                      Goles
                    </th>
                    <th className="px-2 py-2.5 text-center">Asist.</th>
                    <th className="px-2 py-2.5 text-center">Faltas</th>
                    <th className="px-2 py-2.5 text-center">F. Lugar</th>
                    <th className="px-2 py-2.5 text-center text-yellow-400">
                      T. Amarilla
                    </th>
                    <th className="px-2 py-2.5 text-center text-red-400">
                      T. Roja
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262626] bg-[#0A0A0A]">
                  {allMatchPlayers.map((pl) => {
                    const st = playerStatMap[pl.id] ?? {
                      goals: 0,
                      assists: 0,
                      fouls: 0,
                      offsides: 0,
                      yellowCards: 0,
                      redCards: 0,
                    };
                    return (
                      <tr key={pl.id}>
                        <td className="px-3 py-2 font-semibold text-white">
                          <span className="mr-1.5 rounded bg-[#262626] px-1.5 py-0.5 text-[10px] text-[#FACC15]">
                            {pl.teamLabel}
                          </span>
                          {pl.name}
                        </td>
                        {(
                          [
                            "goals",
                            "assists",
                            "fouls",
                            "offsides",
                            "yellowCards",
                            "redCards",
                          ] as const
                        ).map((field) => (
                          <td key={field} className="px-2 py-1.5 text-center">
                            <input
                              type="number"
                              min={0}
                              max={field === "redCards" ? 2 : 50}
                              value={st[field]}
                              onChange={(e) =>
                                updateStatField(
                                  pl.id,
                                  field,
                                  Number(e.target.value)
                                )
                              }
                              className="w-14 rounded-lg border border-[#262626] bg-[#141414] px-2 py-1 text-center font-bold text-white tabular-nums focus:border-[#FACC15] focus:outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <button
              type="submit"
              disabled={savingResult}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-5 py-3 text-sm font-extrabold text-[#0A0A0A] hover:bg-[#EAB308] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>
                {savingResult
                  ? "Guardando..."
                  : "Guardar resultado y estadísticas"}
              </span>
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
