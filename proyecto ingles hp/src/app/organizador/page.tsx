"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Trophy, Plus, Calendar, Users, ArrowRight, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

interface TeamOption {
  id: string;
  name: string;
  shortName: string;
  startingLineupSize: number;
  _count: { players: number };
}

interface TournamentItem {
  id: string;
  name: string;
  format: "LEAGUE" | "KNOCKOUT";
  pitchFormat: number;
  bracketSize: number | null;
  isTwoLegged: boolean;
  durationDays: number;
  status: string;
  completedMatches: number;
  totalMatches: number;
  _count: { teams: number };
  championTeam: { name: string } | null;
}

export default function OrganizerDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [tournaments, setTournaments] = useState<TournamentItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [format, setFormat] = useState<"LEAGUE" | "KNOCKOUT">("LEAGUE");
  const [pitchFormat, setPitchFormat] = useState<5 | 7 | 11>(7);
  const [bracketSize, setBracketSize] = useState<16 | 32 | 64>(16);
  const [isTwoLegged, setIsTwoLegged] = useState(false);
  const [durationDays, setDurationDays] = useState<number>(30);
  const [startDate, setStartDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, trRes] = await Promise.all([
        fetch("/api/teams"),
        fetch("/api/tournaments?mine=true"),
      ]);
      if (tRes.ok) {
        const tj = await tRes.json();
        setTeams(tj.teams ?? []);
      }
      if (trRes.ok) {
        const trj = await trRes.json();
        setTournaments(trj.tournaments ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "ORGANIZER") {
      loadData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading, loadData]);

  if (authLoading || loading) {
    return (
      <div className="py-16 text-center text-sm text-neutral-400">
        Cargando panel del organizador...
      </div>
    );
  }

  if (!user || user.role !== "ORGANIZER") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#262626] bg-[#141414] p-8 text-center space-y-4">
        <ShieldAlert className="mx-auto h-10 w-10 text-[#FACC15]" />
        <h1 className="text-xl font-extrabold text-white">
          Acceso exclusivo para Organizadores
        </h1>
        <p className="text-sm text-neutral-400">
          Inicia sesión con una cuenta de rol{" "}
          <span className="text-[#FACC15] font-bold">Organizador</span> para
          crear torneos y gestionar marcadores.
        </p>
        <Link
          href="/auth"
          className="inline-block rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-extrabold text-[#0A0A0A] hover:bg-[#EAB308]"
        >
          Ir a iniciar sesión
        </Link>
      </div>
    );
  }

  async function handleCreateTournament(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/tournaments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          format,
          pitchFormat,
          bracketSize: format === "KNOCKOUT" ? bracketSize : null,
          isTwoLegged: format === "KNOCKOUT" ? isTwoLegged : false,
          durationDays,
          startDate,
          teamIds: selectedTeamIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "No se pudo crear el torneo.");
        return;
      }

      setName("");
      setDescription("");
      setSelectedTeamIds([]);
      setSuccess(
        "Torneo creado. Puedes editar su duración, inscribir más equipos y generar el calendario."
      );
      await loadData();
    } catch {
      setError("Error de conexión.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-[#FACC15]">
          Panel de Organizador
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white mt-1">
          Gestión de Torneos y Competiciones
        </h1>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Create Tournament Form */}
        <section className="lg:col-span-5 rounded-2xl border border-[#262626] bg-[#141414] p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Plus className="h-5 w-5 text-[#FACC15]" />
            Crear nuevo torneo
          </h2>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-300">
              {error}
            </div>
          )}
          {success && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-300">
              {success}
            </div>
          )}

          <form onSubmit={handleCreateTournament} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-neutral-300 mb-1">
                Nombre del torneo
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Copa Apertura Dorada"
                className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2.5 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-300 mb-1">
                Descripción (opcional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Reglamento o detalles..."
                className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm text-white focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Formato
                </label>
                <select
                  value={format}
                  onChange={(e) =>
                    setFormat(e.target.value as "LEAGUE" | "KNOCKOUT")
                  }
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2.5 text-sm font-bold text-white focus:border-[#FACC15] focus:outline-none"
                >
                  <option value="LEAGUE">Liga</option>
                  <option value="KNOCKOUT">Eliminatorias</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Jugadores en cancha
                </label>
                <select
                  value={pitchFormat}
                  onChange={(e) =>
                    setPitchFormat(Number(e.target.value) as 5 | 7 | 11)
                  }
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2.5 text-sm font-bold text-white focus:border-[#FACC15] focus:outline-none"
                >
                  <option value={5}>5v5</option>
                  <option value={7}>7v7</option>
                  <option value={11}>11v11</option>
                </select>
              </div>
            </div>

            {format === "KNOCKOUT" && (
              <div className="rounded-xl border border-[#262626] bg-[#0A0A0A] p-3.5 space-y-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Tamaño de cuadro (equipos)
                  </label>
                  <select
                    value={bracketSize}
                    onChange={(e) =>
                      setBracketSize(Number(e.target.value) as 16 | 32 | 64)
                    }
                    className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-sm font-bold text-white focus:border-[#FACC15] focus:outline-none"
                  >
                    <option value={16}>16 equipos</option>
                    <option value={32}>32 equipos</option>
                    <option value={64}>64 equipos</option>
                  </select>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#FACC15] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isTwoLegged}
                    onChange={(e) => setIsTwoLegged(e.target.checked)}
                    className="accent-[#FACC15]"
                  />
                  <span>Cruces a ida y vuelta</span>
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Fecha de inicio
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Duración (días)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={730}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold text-white focus:border-[#FACC15] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-300 mb-1.5">
                Inscribir equipos registrados ({selectedTeamIds.length}{" "}
                seleccionados)
              </label>
              <div className="max-h-40 overflow-y-auto rounded-xl border border-[#262626] bg-[#0A0A0A] p-2 space-y-1.5">
                {teams.length === 0 ? (
                  <p className="text-xs text-neutral-500 p-2">
                    No hay equipos registrados aún.
                  </p>
                ) : (
                  teams.map((t) => {
                    const checked = selectedTeamIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className="flex items-center justify-between rounded-lg border border-[#262626] bg-[#141414] px-3 py-2 text-xs cursor-pointer hover:border-[#FACC15]/50"
                      >
                        <div>
                          <span className="font-bold text-white">{t.name}</span>
                          <span className="ml-2 text-neutral-400">
                            ({t.startingLineupSize}v{t.startingLineupSize} ·{" "}
                            {t._count.players} jug.)
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setSelectedTeamIds((prev) =>
                              e.target.checked
                                ? [...prev, t.id]
                                : prev.filter((x) => x !== t.id)
                            );
                          }}
                          className="accent-[#FACC15]"
                        />
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#FACC15] py-3 text-sm font-extrabold text-[#0A0A0A] hover:bg-[#EAB308] disabled:opacity-50"
            >
              {submitting ? "Creando torneo..." : "Crear torneo"}
            </button>
          </form>
        </section>

        {/* Organizer's Tournaments List */}
        <section className="lg:col-span-7 space-y-4">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#FACC15]" />
            Mis torneos ({tournaments.length})
          </h2>

          {tournaments.length === 0 ? (
            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-8 text-center text-sm text-neutral-400">
              Aún no has creado torneos. Usa el formulario para iniciar tu
              primera competición.
            </div>
          ) : (
            <div className="space-y-3">
              {tournaments.map((tr) => (
                <Link
                  key={tr.id}
                  href={`/torneos/${tr.id}`}
                  className="block rounded-2xl border border-[#262626] bg-[#141414] p-5 hover:border-[#FACC15] transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="rounded-md bg-[#FACC15]/15 px-2 py-0.5 text-[10px] font-bold text-[#FACC15] uppercase">
                          {tr.format === "LEAGUE" ? "Liga" : "Eliminatorias"}
                        </span>
                        <span className="text-xs text-neutral-400">
                          {tr.pitchFormat}v{tr.pitchFormat}
                          {tr.format === "KNOCKOUT" && tr.bracketSize
                            ? ` · Cuadro ${tr.bracketSize}${
                                tr.isTwoLegged ? " (Ida y vuelta)" : ""
                              }`
                            : ""}
                        </span>
                      </div>
                      <h3 className="text-lg font-extrabold text-white">
                        {tr.name}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-4 text-xs text-neutral-400">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-[#FACC15]" />
                          {tr._count.teams} equipos
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-[#FACC15]" />
                          Duración: {tr.durationDays} días
                        </span>
                        <span>
                          Partidos: {tr.completedMatches}/{tr.totalMatches}
                        </span>
                      </div>
                      {tr.championTeam && (
                        <p className="mt-2 text-xs font-bold text-[#FACC15]">
                          Campeón: {tr.championTeam.name}
                        </p>
                      )}
                    </div>
                    <ArrowRight className="h-5 w-5 text-[#FACC15] shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
