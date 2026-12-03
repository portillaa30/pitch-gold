"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Shield, UserPlus, Users, Calendar, ArrowRight, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

interface CoachTeam {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  startingLineupSize: number;
  _count: { players: number; tournamentEntries: number };
}

interface TeamMatchSummary {
  id: string;
  roundName: string | null;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  tournament: { id: string; name: string };
  homeTeam: { id: string; name: string } | null;
  awayTeam: { id: string; name: string } | null;
}

export default function CoachDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [teams, setTeams] = useState<CoachTeam[]>([]);
  const [matches, setMatches] = useState<TeamMatchSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Create team form
  const [teamName, setTeamName] = useState("");
  const [shortName, setShortName] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#FACC15");
  const [startingLineupSize, setStartingLineupSize] = useState<5 | 7 | 11>(7);
  const [teamMsg, setTeamMsg] = useState<string | null>(null);
  const [teamErr, setTeamErr] = useState<string | null>(null);

  // Add player form
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [playerAge, setPlayerAge] = useState<number>(22);
  const [playerPosition, setPlayerPosition] = useState<
    "Portero" | "Defensa" | "Mediocampista" | "Delantero"
  >("Mediocampista");
  const [shirtNumber, setShirtNumber] = useState<string>("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [playerMsg, setPlayerMsg] = useState<string | null>(null);
  const [playerErr, setPlayerErr] = useState<string | null>(null);

  const loadCoachData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/teams?mine=true", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        const myTeams: CoachTeam[] = json.teams ?? [];
        setTeams(myTeams);
        if (myTeams.length > 0 && !selectedTeamId) {
          setSelectedTeamId(myTeams[0].id);
        }

        // Fetch matches for coach's teams
        const details = await Promise.all(
          myTeams.map((t) =>
            fetch(`/api/teams/${t.id}`, { cache: "no-store" }).then((r) =>
              r.ok ? r.json() : null
            )
          )
        );
        const matchMap = new Map<string, TeamMatchSummary>();
        for (const d of details) {
          for (const m of d?.team?.matches ?? []) {
            matchMap.set(m.id, m);
          }
        }
        setMatches(Array.from(matchMap.values()));
      }
    } finally {
      setLoading(false);
    }
  }, [selectedTeamId]);

  useEffect(() => {
    if (user?.role === "COACH") {
      loadCoachData();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [user, authLoading, loadCoachData]);

  if (authLoading || loading) {
    return (
      <div className="py-16 text-center text-sm text-neutral-400">
        Cargando panel del técnico...
      </div>
    );
  }

  if (!user || user.role !== "COACH") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#262626] bg-[#141414] p-8 text-center space-y-4">
        <ShieldAlert className="mx-auto h-10 w-10 text-[#FACC15]" />
        <h1 className="text-xl font-extrabold text-white">
          Acceso exclusivo para Técnicos
        </h1>
        <p className="text-sm text-neutral-400">
          Inicia sesión con una cuenta de rol{" "}
          <span className="text-[#FACC15] font-bold">Técnico</span> para
          registrar equipos, inscribir jugadores y subir alineaciones.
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

  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    setTeamMsg(null);
    setTeamErr(null);

    const res = await fetch("/api/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: teamName,
        shortName,
        primaryColor,
        startingLineupSize,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setTeamErr(json.error ?? "Error al crear el equipo.");
      return;
    }

    setTeamName("");
    setShortName("");
    setSelectedTeamId(json.team.id);
    setTeamMsg(
      "Equipo registrado correctamente. Ya está disponible para que un organizador lo inscriba en torneos."
    );
    await loadCoachData();
  }

  async function handleAddPlayer(e: React.FormEvent) {
    e.preventDefault();
    setPlayerMsg(null);
    setPlayerErr(null);

    const res = await fetch("/api/players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        teamId: selectedTeamId,
        name: playerName,
        age: playerAge,
        position: playerPosition,
        shirtNumber: shirtNumber ? Number(shirtNumber) : null,
        photoUrl,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setPlayerErr(json.error ?? "No se pudo inscribir al jugador.");
      return;
    }

    setPlayerName("");
    setShirtNumber("");
    setPhotoUrl("");
    setPlayerMsg("Jugador añadido a la plantilla sin límite de cupos.");
    await loadCoachData();
  }

  return (
    <div className="space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-[#FACC15]">
          Panel de Técnico
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-white mt-1">
          Equipos, Plantillas y Alineaciones
        </h1>
      </div>

      {/* Forms Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Create Team */}
        <section className="rounded-2xl border border-[#262626] bg-[#141414] p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#FACC15]" />
            Registrar nuevo equipo
          </h2>

          {teamErr && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300">
              {teamErr}
            </div>
          )}
          {teamMsg && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300">
              {teamMsg}
            </div>
          )}

          <form onSubmit={handleCreateTeam} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Nombre del equipo
                </label>
                <input
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Ej. Halcones Negros"
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Siglas
                </label>
                <input
                  type="text"
                  required
                  maxLength={5}
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value.toUpperCase())}
                  placeholder="HAL"
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold uppercase text-white focus:border-[#FACC15] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Titulares en cancha
                </label>
                <select
                  value={startingLineupSize}
                  onChange={(e) =>
                    setStartingLineupSize(Number(e.target.value) as 5 | 7 | 11)
                  }
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold text-white focus:border-[#FACC15] focus:outline-none"
                >
                  <option value={5}>5 titulares (5v5)</option>
                  <option value={7}>7 titulares (7v7)</option>
                  <option value={11}>11 titulares (11v11)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Color principal
                </label>
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-10 w-full cursor-pointer rounded-xl border border-[#262626] bg-[#0A0A0A] p-1"
                />
              </div>
            </div>

            <p className="text-[11px] text-neutral-400">
              Nota: El número de titulares (5, 7 u 11) define el máximo en
              cancha por partido, pero{" "}
              <span className="text-[#FACC15] font-semibold">
                no restringe
              </span>{" "}
              el total de jugadores que puedes inscribir en tu plantilla.
            </p>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#FACC15] py-2.5 text-sm font-extrabold text-[#0A0A0A] hover:bg-[#EAB308]"
            >
              Guardar equipo
            </button>
          </form>
        </section>

        {/* Add Player */}
        <section className="rounded-2xl border border-[#262626] bg-[#141414] p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-[#FACC15]" />
            Inscribir jugador en plantilla
          </h2>

          {playerErr && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300">
              {playerErr}
            </div>
          )}
          {playerMsg && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300">
              {playerMsg}
            </div>
          )}

          {teams.length === 0 ? (
            <p className="text-sm text-neutral-400">
              Primero registra al menos un equipo para añadir jugadores.
            </p>
          ) : (
            <form onSubmit={handleAddPlayer} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Equipo
                </label>
                <select
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold text-white focus:border-[#FACC15] focus:outline-none"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t._count.players} inscritos)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Nombre completo
                  </label>
                  <input
                    type="text"
                    required
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Ej. Andrés Gómez"
                    className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Edad
                  </label>
                  <input
                    type="number"
                    required
                    min={10}
                    max={60}
                    value={playerAge}
                    onChange={(e) => setPlayerAge(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold text-white focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Posición
                  </label>
                  <select
                    value={playerPosition}
                    onChange={(e) =>
                      setPlayerPosition(
                        e.target.value as
                          | "Portero"
                          | "Defensa"
                          | "Mediocampista"
                          | "Delantero"
                      )
                    }
                    className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold text-white focus:border-[#FACC15] focus:outline-none"
                  >
                    <option value="Portero">Portero</option>
                    <option value="Defensa">Defensa</option>
                    <option value="Mediocampista">Mediocampista</option>
                    <option value="Delantero">Delantero</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Dorsal (opcional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={shirtNumber}
                    onChange={(e) => setShirtNumber(e.target.value)}
                    placeholder="10"
                    className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm font-bold text-white focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  URL de fotografía (opcional)
                </label>
                <input
                  type="url"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] px-3 py-2 text-sm text-white focus:border-[#FACC15] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#FACC15] py-2.5 text-sm font-extrabold text-[#0A0A0A] hover:bg-[#EAB308]"
              >
                Agregar jugador a la plantilla
              </button>
            </form>
          )}
        </section>
      </div>

      {/* My Teams & Matches for Lineup Builder */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Users className="h-5 w-5 text-[#FACC15]" />
            Mis equipos ({teams.length})
          </h2>
          {teams.map((t) => (
            <Link
              key={t.id}
              href={`/equipos/${t.id}`}
              className="flex items-center justify-between rounded-2xl border border-[#262626] bg-[#141414] p-4 hover:border-[#FACC15] transition-colors"
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-xs font-black text-[#0A0A0A]"
                  style={{ backgroundColor: t.primaryColor }}
                >
                  {t.shortName}
                </div>
                <div>
                  <p className="text-sm font-extrabold text-white">{t.name}</p>
                  <p className="text-xs text-neutral-400">
                    {t.startingLineupSize} titulares · {t._count.players}{" "}
                    jugadores inscritos
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#FACC15]" />
            </Link>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Calendar className="h-5 w-5 text-[#FACC15]" />
            Partidos para cargar alineación ({matches.length})
          </h2>
          {matches.length === 0 ? (
            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-6 text-sm text-neutral-400">
              Tus equipos aún no tienen partidos programados en torneos.
            </div>
          ) : (
            matches.map((m) => (
              <Link
                key={m.id}
                href={`/partidos/${m.id}`}
                className="flex items-center justify-between rounded-2xl border border-[#262626] bg-[#141414] p-4 hover:border-[#FACC15] transition-colors"
              >
                <div>
                  <p className="text-[11px] font-bold text-[#FACC15]">
                    {m.tournament.name} · {m.roundName}
                  </p>
                  <p className="text-sm font-bold text-white">
                    {m.homeTeam?.name ?? "TBD"} vs {m.awayTeam?.name ?? "TBD"}
                  </p>
                </div>
                <span className="rounded-xl bg-[#FACC15] px-3 py-1.5 text-xs font-extrabold text-[#0A0A0A]">
                  Cargar alineación
                </span>
              </Link>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
