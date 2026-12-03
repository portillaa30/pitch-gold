"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Trophy,
  Calendar,
  Users,
  Award,
  Clock,
  Play,
  PlusCircle,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { FollowButton } from "@/components/FollowButton";
import { KnockoutBracket } from "@/components/KnockoutBracket";
import type { StandingRow } from "@/lib/standings";

interface TournamentDetailResponse {
  tournament: {
    id: string;
    name: string;
    description: string | null;
    format: "LEAGUE" | "KNOCKOUT";
    pitchFormat: number;
    bracketSize: number | null;
    isTwoLegged: boolean;
    durationDays: number;
    startDate: string;
    endDate: string;
    status: "UPCOMING" | "ACTIVE" | "COMPLETED";
    organizerId: string;
    organizer: { id: string; name: string };
    championTeam: { id: string; name: string; shortName: string } | null;
    teams: Array<{
      id: string;
      teamId: string;
      team: {
        id: string;
        name: string;
        shortName: string;
        primaryColor: string;
        startingLineupSize: number;
        _count: { players: number };
      };
    }>;
    matches: Array<{
      id: string;
      matchday: number;
      roundName: string | null;
      status: string;
      homeScore: number | null;
      awayScore: number | null;
      leg2HomeScore: number | null;
      leg2AwayScore: number | null;
      decidedByPenalties: boolean;
      homePenalties: number | null;
      awayPenalties: number | null;
      winnerTeamId: string | null;
      homeTeam: { id: string; name: string; shortName: string } | null;
      awayTeam: { id: string; name: string; shortName: string } | null;
      lineups: Array<{ teamId: string }>;
    }>;
  };
  standings: StandingRow[];
  maxAvailableMatchday: number;
}

export default function TournamentDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useAuth();

  const [data, setData] = useState<TournamentDetailResponse | null>(null);
  const [selectedMatchday, setSelectedMatchday] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [allTeams, setAllTeams] = useState<
    Array<{ id: string; name: string; startingLineupSize: number }>
  >([]);
  const [selectedNewTeamIds, setSelectedNewTeamIds] = useState<string[]>([]);
  const [durationInput, setDurationInput] = useState<number>(30);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadTournament = useCallback(async () => {
    setLoading(true);
    try {
      const qs = selectedMatchday ? `?maxMatchday=${selectedMatchday}` : "";
      const res = await fetch(`/api/tournaments/${id}${qs}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json: TournamentDetailResponse = await res.json();
        setData(json);
        setDurationInput(json.tournament.durationDays);
      }
    } finally {
      setLoading(false);
    }
  }, [id, selectedMatchday]);

  useEffect(() => {
    loadTournament();
  }, [loadTournament]);

  useEffect(() => {
    if (user?.role === "ORGANIZER") {
      fetch("/api/teams")
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.teams) setAllTeams(res.teams);
        })
        .catch(() => {});
    }
  }, [user]);

  if (loading && !data) {
    return (
      <div className="py-16 text-center text-sm text-neutral-400">
        Cargando torneo...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-sm text-neutral-400">
        Torneo no encontrado.
      </div>
    );
  }

  const { tournament, standings, maxAvailableMatchday } = data;
  const isOwner =
    user?.role === "ORGANIZER" && user.id === tournament.organizerId;

  const enrolledIds = new Set(tournament.teams.map((t) => t.teamId));
  const availableToEnroll = allTeams.filter((t) => !enrolledIds.has(t.id));

  async function handleUpdateDuration(finalizeNow = false) {
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/tournaments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durationDays: durationInput,
          ...(finalizeNow ? { status: "COMPLETED" } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Error al actualizar duración.");
      } else {
        setFeedback(
          finalizeNow
            ? "Torneo finalizado y campeón determinado."
            : "Duración del torneo actualizada correctamente."
        );
        await loadTournament();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleEnrollTeams() {
    if (selectedNewTeamIds.length === 0) return;
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/tournaments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addTeamIds: selectedNewTeamIds }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "No se pudieron inscribir los equipos.");
      } else {
        setSelectedNewTeamIds([]);
        setFeedback("Equipos inscritos al torneo.");
        await loadTournament();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateFixtures() {
    setBusy(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/tournaments/${id}/generate-fixtures`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "No se pudieron generar los partidos.");
      } else {
        setFeedback(`Calendario generado (${json.created} partidos/cruces).`);
        await loadTournament();
      }
    } finally {
      setBusy(false);
    }
  }

  const endDateFormatted = new Date(tournament.endDate).toLocaleDateString(
    "es-ES",
    { day: "2-digit", month: "short", year: "numeric" }
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-[#262626] bg-[#141414] p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[#FACC15] px-2.5 py-1 text-xs font-black text-[#0A0A0A] uppercase">
                {tournament.format === "LEAGUE" ? "Liga" : "Eliminatorias"}
              </span>
              <span className="rounded-lg border border-[#262626] bg-[#0A0A0A] px-2.5 py-1 text-xs font-bold text-white">
                {tournament.pitchFormat}v{tournament.pitchFormat}
              </span>
              {tournament.format === "KNOCKOUT" && tournament.bracketSize && (
                <span className="rounded-lg border border-[#262626] bg-[#0A0A0A] px-2.5 py-1 text-xs font-semibold text-neutral-300">
                  Cuadro {tournament.bracketSize} ·{" "}
                  {tournament.isTwoLegged ? "Ida y vuelta" : "Partido único"}
                </span>
              )}
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-bold uppercase ${
                  tournament.status === "COMPLETED"
                    ? "bg-[#FACC15]/20 text-[#FACC15]"
                    : tournament.status === "ACTIVE"
                      ? "bg-emerald-500/20 text-emerald-400"
                      : "bg-neutral-800 text-neutral-300"
                }`}
              >
                {tournament.status === "COMPLETED"
                  ? "Finalizado"
                  : tournament.status === "ACTIVE"
                    ? "En curso"
                    : "Próximo"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-white">
              {tournament.name}
            </h1>
            {tournament.description && (
              <p className="text-sm text-neutral-400 max-w-2xl">
                {tournament.description}
              </p>
            )}
          </div>
          <FollowButton entityType="TOURNAMENT" entityId={tournament.id} />
        </div>

        <div className="flex flex-wrap gap-5 pt-2 text-xs sm:text-sm text-neutral-300">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-4 w-4 text-[#FACC15]" />
            {tournament.teams.length} equipos inscritos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-[#FACC15]" />
            Duración: {tournament.durationDays} días (cierre: {endDateFormatted})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-[#FACC15]" />
            Organiza: {tournament.organizer.name}
          </span>
        </div>

        {tournament.championTeam && (
          <div className="mt-2 flex items-center gap-3 rounded-2xl border border-[#FACC15] bg-[#FACC15]/10 px-4 py-3">
            <Award className="h-6 w-6 text-[#FACC15] shrink-0" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                Campeón del torneo
              </p>
              <Link
                href={`/equipos/${tournament.championTeam.id}`}
                className="text-lg font-black text-white hover:text-[#FACC15]"
              >
                {tournament.championTeam.name}
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Organizer Controls */}
      {isOwner && (
        <section className="rounded-2xl border border-[#FACC15]/40 bg-[#141414] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#FACC15] uppercase tracking-wider">
              Controles del Organizador
            </h2>
            {tournament.matches.length === 0 && (
              <button
                type="button"
                disabled={busy || tournament.teams.length < 2}
                onClick={handleGenerateFixtures}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-4 py-2 text-xs font-extrabold text-[#0A0A0A] hover:bg-[#EAB308] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span>
                  {tournament.format === "LEAGUE"
                    ? "Generar calendario de liga"
                    : "Generar cuadro eliminatorio"}
                </span>
              </button>
            )}
          </div>

          {feedback && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>{feedback}</span>
            </div>
          )}
          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            {/* Editable Tournament Duration */}
            <div className="rounded-xl border border-[#262626] bg-[#0A0A0A] p-4 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Editar duración del torneo (días)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={730}
                  value={durationInput}
                  onChange={(e) => setDurationInput(Number(e.target.value))}
                  className="w-28 rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm font-bold text-white focus:border-[#FACC15] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleUpdateDuration(false)}
                  className="rounded-xl border border-[#FACC15] bg-[#FACC15]/15 px-3.5 py-2 text-xs font-bold text-[#FACC15] hover:bg-[#FACC15]/25"
                >
                  Guardar duración
                </button>
                {tournament.status !== "COMPLETED" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleUpdateDuration(true)}
                    className="rounded-xl bg-[#FACC15] px-3.5 py-2 text-xs font-extrabold text-[#0A0A0A] hover:bg-[#EAB308]"
                  >
                    Finalizar y definir campeón
                  </button>
                )}
              </div>
              <p className="text-[11px] text-neutral-500">
                Puedes alargar o acortar la duración en cualquier momento. Al
                cumplirse la duración, el sistema determina al campeón.
              </p>
            </div>

            {/* Enroll existing teams */}
            <div className="rounded-xl border border-[#262626] bg-[#0A0A0A] p-4 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Inscribir equipos existentes
              </label>
              {availableToEnroll.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  Todos los equipos registrados ya están en este torneo.
                </p>
              ) : (
                <>
                  <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
                    {availableToEnroll.map((team) => {
                      const checked = selectedNewTeamIds.includes(team.id);
                      return (
                        <label
                          key={team.id}
                          className="flex items-center justify-between rounded-lg border border-[#262626] bg-[#141414] px-3 py-1.5 text-xs cursor-pointer"
                        >
                          <span className="text-white font-semibold">
                            {team.name} ({team.startingLineupSize}v
                            {team.startingLineupSize})
                          </span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedNewTeamIds((prev) =>
                                e.target.checked
                                  ? [...prev, team.id]
                                  : prev.filter((x) => x !== team.id)
                              );
                            }}
                            className="accent-[#FACC15]"
                          />
                        </label>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={busy || selectedNewTeamIds.length === 0}
                    onClick={handleEnrollTeams}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] px-3.5 py-2 text-xs font-extrabold text-[#0A0A0A] hover:bg-[#EAB308] disabled:opacity-50"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>Inscribir seleccionados</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* League Standings Table OR Knockout Bracket */}
      {tournament.format === "LEAGUE" ? (
        <section className="rounded-2xl border border-[#262626] bg-[#141414] overflow-hidden">
          <div className="border-b border-[#262626] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#FACC15]" />
                Tabla de posiciones
              </h2>
              <p className="text-[11px] text-neutral-400">
                Victoria +3 pts · Empate +1 pt · Derrota 0 pts · Desempate: 1)
                Puntos 2) Dif. de gol 3) Duelos directos
              </p>
            </div>
            {maxAvailableMatchday > 0 && (
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-neutral-400">
                  Hasta jornada:
                </label>
                <select
                  value={selectedMatchday}
                  onChange={(e) => setSelectedMatchday(e.target.value)}
                  className="rounded-lg border border-[#262626] bg-[#0A0A0A] px-3 py-1.5 text-xs font-bold text-white focus:border-[#FACC15] focus:outline-none"
                >
                  <option value="">Todas las jornadas</option>
                  {Array.from(
                    { length: maxAvailableMatchday },
                    (_, i) => i + 1
                  ).map((md) => (
                    <option key={md} value={String(md)}>
                      Jornada {md}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#0A0A0A] text-[11px] uppercase tracking-wider text-neutral-400">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Equipo</th>
                  <th className="px-3 py-3 text-center">PJ</th>
                  <th className="px-3 py-3 text-center">PG</th>
                  <th className="px-3 py-3 text-center">PE</th>
                  <th className="px-3 py-3 text-center">PP</th>
                  <th className="px-3 py-3 text-center">GF</th>
                  <th className="px-3 py-3 text-center">GC</th>
                  <th className="px-3 py-3 text-center">DG</th>
                  <th className="px-4 py-3 text-center text-[#FACC15]">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
                {standings.map((row) => (
                  <tr
                    key={row.teamId}
                    className="hover:bg-[#1C1C1C] transition-colors"
                  >
                    <td className="px-4 py-3 font-black tabular-nums text-[#FACC15]">
                      {row.position}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/equipos/${row.teamId}`}
                        className="font-bold text-white hover:text-[#FACC15]"
                      >
                        {row.teamName}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {row.played}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {row.wins}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {row.draws}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums text-neutral-400">
                      {row.losses}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {row.goalsFor}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {row.goalsAgainst}
                    </td>
                    <td className="px-3 py-3 text-center font-bold tabular-nums">
                      {row.goalDifference > 0
                        ? `+${row.goalDifference}`
                        : row.goalDifference}
                    </td>
                    <td className="px-4 py-3 text-center font-black text-[#FACC15] tabular-nums">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#FACC15]" />
            Cuadro de eliminatorias
          </h2>
          <KnockoutBracket
            matches={tournament.matches}
            isTwoLegged={tournament.isTwoLegged}
          />
        </section>
      )}

      {/* Matchday / Fixtures List */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <Calendar className="h-5 w-5 text-[#FACC15]" />
          Calendario de partidos ({tournament.matches.length})
        </h2>
        {tournament.matches.length === 0 ? (
          <div className="rounded-2xl border border-[#262626] bg-[#141414] p-6 text-sm text-neutral-400">
            No hay partidos programados aún.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {tournament.matches.map((m) => (
              <Link
                key={m.id}
                href={`/partidos/${m.id}`}
                className="flex items-center justify-between rounded-2xl border border-[#262626] bg-[#141414] p-4 hover:border-[#FACC15] transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                    {m.roundName ?? `Fecha ${m.matchday}`}
                  </span>
                  <p className="truncate text-sm font-bold text-white">
                    {m.homeTeam?.name ?? "Por definir"} vs{" "}
                    {m.awayTeam?.name ?? "Por definir"}
                  </p>
                  <p className="text-[11px] text-neutral-400">
                    Alineaciones cargadas: {m.lineups.length}/2
                  </p>
                </div>

                <div className="ml-3 shrink-0 text-right">
                  {m.status === "COMPLETED" || m.status === "LEG1_COMPLETED" ? (
                    <span className="inline-block rounded-xl bg-[#0A0A0A] border border-[#262626] px-3 py-1.5 text-sm font-black text-[#FACC15] tabular-nums">
                      {m.homeScore} - {m.awayScore}
                    </span>
                  ) : (
                    <span className="inline-block rounded-xl border border-[#FACC15]/40 bg-[#FACC15]/10 px-3 py-1.5 text-xs font-bold text-[#FACC15]">
                      Abrir centro
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
