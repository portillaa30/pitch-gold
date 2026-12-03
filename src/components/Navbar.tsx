"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Search,
  Star,
  Trophy,
  Shield,
  User as UserIcon,
  LogOut,
  LogIn,
  LayoutDashboard,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";

interface SearchResult {
  teams: Array<{
    id: string;
    name: string;
    shortName: string;
    primaryColor: string;
    startingLineupSize: number;
    playerCount: number;
  }>;
  players: Array<{
    id: string;
    name: string;
    position: string;
    teamName: string;
    teamId: string;
    stats: { goals: number; assists: number };
  }>;
  tournaments: Array<{
    id: string;
    name: string;
    format: string;
    pitchFormat: number;
    status: string;
    teamCount: number;
  }>;
}

interface FavoritesPayload {
  teams: Array<{
    id: string;
    name: string;
    shortName: string;
    primaryColor: string;
    startingLineupSize: number;
    playerCount: number;
  }>;
  players: Array<{
    id: string;
    name: string;
    position: string;
    teamName: string;
    stats: { goals: number; assists: number };
  }>;
  tournaments: Array<{
    id: string;
    name: string;
    format: string;
    pitchFormat: number;
    status: string;
    durationDays: number;
    teamCount: number;
    totalMatches: number;
    completedMatches: number;
    championName: string | null;
  }>;
}

type DropdownSection = "BUSCAR" | "FAVORITOS" | "TORNEOS";

export function Navbar() {
  const { user, signOut, toggleFavorite, favoriteIds } = useAuth();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<DropdownSection>("BUSCAR");
  const [query, setQuery] = useState("");
  const [searchData, setSearchData] = useState<SearchResult>({
    teams: [],
    players: [],
    tournaments: [],
  });
  const [favoritesData, setFavoritesData] = useState<FavoritesPayload>({
    teams: [],
    players: [],
    tournaments: [],
  });
  const [searching, setSearching] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(query.trim())}`
        );
        if (res.ok) {
          setSearchData(await res.json());
        }
      } finally {
        setSearching(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query, menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    fetch("/api/favorites", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setFavoritesData(data);
      })
      .catch(() => {});
  }, [menuOpen, favoriteIds]);

  const totalFavorites =
    favoritesData.teams.length + favoritesData.players.length;

  return (
    <header className="sticky top-0 z-50 border-b border-[#262626] bg-[#0A0A0A]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Brand + Dropdown Menu */}
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 group"
            onClick={() => setMenuOpen(false)}
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FACC15] text-[#0A0A0A] font-black tracking-tighter shadow-[0_0_20px_rgba(250,204,21,0.3)] transition-transform group-hover:scale-105">
              AD
            </div>
            <div className="hidden sm:block">
              <span className="block text-sm font-extrabold tracking-wide text-white uppercase">
                Arena Dorada
              </span>
              <span className="block text-[10px] font-medium tracking-widest text-[#FACC15] uppercase">
                Fútbol & Torneos
              </span>
            </div>
          </Link>

          {/* Main Navigation Dropdown Menu (Buscar / Favoritos / Torneos) */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all ${
                menuOpen
                  ? "border-[#FACC15] bg-[#FACC15] text-[#0A0A0A]"
                  : "border-[#262626] bg-[#141414] text-white hover:border-[#FACC15]/70"
              }`}
            >
              <span>Menú principal</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  menuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {menuOpen && (
              <div className="absolute left-0 mt-2 w-[92vw] max-w-2xl rounded-2xl border border-[#262626] bg-[#141414] shadow-2xl shadow-black/80 overflow-hidden">
                {/* 3 Required Dropdown Sections Tabs */}
                <div className="grid grid-cols-3 border-b border-[#262626] bg-[#0A0A0A]">
                  <button
                    type="button"
                    onClick={() => setActiveSection("BUSCAR")}
                    className={`flex items-center justify-center gap-2 px-3 py-3 text-xs sm:text-sm font-bold transition-colors border-b-2 ${
                      activeSection === "BUSCAR"
                        ? "border-[#FACC15] text-[#FACC15] bg-[#141414]"
                        : "border-transparent text-neutral-400 hover:text-white"
                    }`}
                  >
                    <Search className="h-4 w-4" />
                    <span>Buscar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection("FAVORITOS")}
                    className={`flex items-center justify-center gap-2 px-3 py-3 text-xs sm:text-sm font-bold transition-colors border-b-2 ${
                      activeSection === "FAVORITOS"
                        ? "border-[#FACC15] text-[#FACC15] bg-[#141414]"
                        : "border-transparent text-neutral-400 hover:text-white"
                    }`}
                  >
                    <Star className="h-4 w-4" />
                    <span>Favoritos</span>
                    {totalFavorites > 0 && (
                      <span className="rounded-full bg-[#FACC15]/20 px-1.5 py-0.5 text-[10px] text-[#FACC15]">
                        {totalFavorites}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSection("TORNEOS")}
                    className={`flex items-center justify-center gap-2 px-3 py-3 text-xs sm:text-sm font-bold transition-colors border-b-2 ${
                      activeSection === "TORNEOS"
                        ? "border-[#FACC15] text-[#FACC15] bg-[#141414]"
                        : "border-transparent text-neutral-400 hover:text-white"
                    }`}
                  >
                    <Trophy className="h-4 w-4" />
                    <span>Torneos</span>
                    {favoritesData.tournaments.length > 0 && (
                      <span className="rounded-full bg-[#FACC15]/20 px-1.5 py-0.5 text-[10px] text-[#FACC15]">
                        {favoritesData.tournaments.length}
                      </span>
                    )}
                  </button>
                </div>

                {/* Section 1: BUSCAR */}
                {activeSection === "BUSCAR" && (
                  <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
                    <div className="relative">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#FACC15]" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Buscar equipos, jugadores o torneos..."
                        className="w-full rounded-xl border border-[#262626] bg-[#0A0A0A] py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-neutral-500 focus:border-[#FACC15] focus:outline-none"
                        autoFocus
                      />
                      {query && (
                        <button
                          type="button"
                          onClick={() => setQuery("")}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {searching ? (
                      <p className="text-xs text-neutral-400 py-4 text-center">
                        Buscando en la base de datos...
                      </p>
                    ) : (
                      <div className="grid gap-4 sm:grid-cols-3">
                        {/* Equipos */}
                        <div className="space-y-2">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                            Equipos ({searchData.teams.length})
                          </h4>
                          {searchData.teams.length === 0 ? (
                            <p className="text-xs text-neutral-500">
                              Sin resultados
                            </p>
                          ) : (
                            searchData.teams.map((t) => (
                              <Link
                                key={t.id}
                                href={`/equipos/${t.id}`}
                                onClick={() => setMenuOpen(false)}
                                className="flex items-center justify-between rounded-lg border border-[#262626] bg-[#0A0A0A] p-2 hover:border-[#FACC15]/60 transition-colors"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-white">
                                    {t.name}
                                  </p>
                                  <p className="text-[10px] text-neutral-400">
                                    {t.startingLineupSize}v{t.startingLineupSize} ·{" "}
                                    {t.playerCount} jug.
                                  </p>
                                </div>
                                <span
                                  className="ml-2 h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: t.primaryColor }}
                                />
                              </Link>
                            ))
                          )}
                        </div>

                        {/* Jugadores */}
                        <div className="space-y-2">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                            Jugadores ({searchData.players.length})
                          </h4>
                          {searchData.players.length === 0 ? (
                            <p className="text-xs text-neutral-500">
                              Sin resultados
                            </p>
                          ) : (
                            searchData.players.map((p) => (
                              <Link
                                key={p.id}
                                href={`/jugadores/${p.id}`}
                                onClick={() => setMenuOpen(false)}
                                className="block rounded-lg border border-[#262626] bg-[#0A0A0A] p-2 hover:border-[#FACC15]/60 transition-colors"
                              >
                                <p className="truncate text-xs font-semibold text-white">
                                  {p.name}
                                </p>
                                <p className="truncate text-[10px] text-neutral-400">
                                  {p.position} · {p.teamName}
                                </p>
                              </Link>
                            ))
                          )}
                        </div>

                        {/* Torneos */}
                        <div className="space-y-2">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                            Torneos ({searchData.tournaments.length})
                          </h4>
                          {searchData.tournaments.length === 0 ? (
                            <p className="text-xs text-neutral-500">
                              Sin resultados
                            </p>
                          ) : (
                            searchData.tournaments.map((tr) => (
                              <Link
                                key={tr.id}
                                href={`/torneos/${tr.id}`}
                                onClick={() => setMenuOpen(false)}
                                className="block rounded-lg border border-[#262626] bg-[#0A0A0A] p-2 hover:border-[#FACC15]/60 transition-colors"
                              >
                                <p className="truncate text-xs font-semibold text-white">
                                  {tr.name}
                                </p>
                                <p className="text-[10px] text-neutral-400">
                                  {tr.format === "LEAGUE"
                                    ? "Liga"
                                    : "Eliminatorias"}{" "}
                                  · {tr.pitchFormat}v{tr.pitchFormat}
                                </p>
                              </Link>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Section 2: FAVORITOS */}
                {activeSection === "FAVORITOS" && (
                  <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
                    {!user ? (
                      <div className="rounded-xl border border-[#262626] bg-[#0A0A0A] p-6 text-center space-y-3">
                        <Star className="mx-auto h-8 w-8 text-[#FACC15]" />
                        <p className="text-sm font-semibold text-white">
                          Inicia sesión para guardar equipos y jugadores
                          favoritos
                        </p>
                        <Link
                          href="/auth"
                          onClick={() => setMenuOpen(false)}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-4 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#EAB308]"
                        >
                          Iniciar sesión / Registrarse
                        </Link>
                      </div>
                    ) : totalFavorites === 0 ? (
                      <div className="rounded-xl border border-[#262626] bg-[#0A0A0A] p-6 text-center">
                        <p className="text-sm text-neutral-400">
                          Aún no sigues equipos ni jugadores. Usa el botón{" "}
                          <span className="text-[#FACC15] font-semibold">
                            Seguir
                          </span>{" "}
                          en cualquier perfil para añadirlo aquí.
                        </p>
                      </div>
                    ) : (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                            Equipos seguidos ({favoritesData.teams.length})
                          </h4>
                          {favoritesData.teams.map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between rounded-xl border border-[#262626] bg-[#0A0A0A] p-2.5"
                            >
                              <Link
                                href={`/equipos/${t.id}`}
                                onClick={() => setMenuOpen(false)}
                                className="min-w-0 flex-1"
                              >
                                <p className="truncate text-xs font-bold text-white hover:text-[#FACC15]">
                                  {t.name}
                                </p>
                                <p className="text-[10px] text-neutral-400">
                                  {t.startingLineupSize}v{t.startingLineupSize} ·{" "}
                                  {t.playerCount} jugadores
                                </p>
                              </Link>
                              <button
                                type="button"
                                onClick={() => toggleFavorite("TEAM", t.id)}
                                className="ml-2 rounded-lg border border-[#262626] px-2 py-1 text-[10px] font-semibold text-neutral-300 hover:border-red-500/60 hover:text-red-400"
                              >
                                Quitar
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-2">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                            Jugadores seguidos ({favoritesData.players.length})
                          </h4>
                          {favoritesData.players.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between rounded-xl border border-[#262626] bg-[#0A0A0A] p-2.5"
                            >
                              <Link
                                href={`/jugadores/${p.id}`}
                                onClick={() => setMenuOpen(false)}
                                className="min-w-0 flex-1"
                              >
                                <p className="truncate text-xs font-bold text-white hover:text-[#FACC15]">
                                  {p.name}
                                </p>
                                <p className="truncate text-[10px] text-neutral-400">
                                  {p.position} · {p.teamName} · {p.stats.goals}{" "}
                                  G
                                </p>
                              </Link>
                              <button
                                type="button"
                                onClick={() => toggleFavorite("PLAYER", p.id)}
                                className="ml-2 rounded-lg border border-[#262626] px-2 py-1 text-[10px] font-semibold text-neutral-300 hover:border-red-500/60 hover:text-red-400"
                              >
                                Quitar
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Section 3: TORNEOS */}
                {activeSection === "TORNEOS" && (
                  <div className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
                    {!user ? (
                      <div className="rounded-xl border border-[#262626] bg-[#0A0A0A] p-6 text-center space-y-3">
                        <Trophy className="mx-auto h-8 w-8 text-[#FACC15]" />
                        <p className="text-sm font-semibold text-white">
                          Inicia sesión para seguir torneos y monitorear su
                          progreso
                        </p>
                        <Link
                          href="/auth"
                          onClick={() => setMenuOpen(false)}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-4 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#EAB308]"
                        >
                          Iniciar sesión
                        </Link>
                      </div>
                    ) : favoritesData.tournaments.length === 0 ? (
                      <div className="rounded-xl border border-[#262626] bg-[#0A0A0A] p-6 text-center space-y-2">
                        <p className="text-sm text-neutral-400">
                          No sigues ningún torneo todavía. Explora los torneos
                          disponibles y presiona{" "}
                          <span className="text-[#FACC15] font-semibold">
                            Seguir
                          </span>
                          .
                        </p>
                        <Link
                          href="/"
                          onClick={() => setMenuOpen(false)}
                          className="inline-block text-xs font-bold text-[#FACC15] hover:underline"
                        >
                          Ver todos los torneos →
                        </Link>
                      </div>
                    ) : (
                      favoritesData.tournaments.map((tr) => {
                        const pct =
                          tr.totalMatches > 0
                            ? Math.round(
                                (tr.completedMatches / tr.totalMatches) * 100
                              )
                            : 0;
                        return (
                          <Link
                            key={tr.id}
                            href={`/torneos/${tr.id}`}
                            onClick={() => setMenuOpen(false)}
                            className="block rounded-xl border border-[#262626] bg-[#0A0A0A] p-3 hover:border-[#FACC15] transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold text-white">
                                  {tr.name}
                                </p>
                                <p className="text-xs text-neutral-400">
                                  {tr.format === "LEAGUE"
                                    ? "Liga"
                                    : "Eliminatorias"}{" "}
                                  · {tr.pitchFormat}v{tr.pitchFormat} ·{" "}
                                  {tr.durationDays} días
                                </p>
                              </div>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  tr.status === "COMPLETED"
                                    ? "bg-[#FACC15]/20 text-[#FACC15]"
                                    : tr.status === "ACTIVE"
                                      ? "bg-emerald-500/20 text-emerald-400"
                                      : "bg-neutral-800 text-neutral-300"
                                }`}
                              >
                                {tr.status === "COMPLETED"
                                  ? "Finalizado"
                                  : tr.status === "ACTIVE"
                                    ? "En curso"
                                    : "Próximo"}
                              </span>
                            </div>
                            <div className="mt-2.5 space-y-1">
                              <div className="flex justify-between text-[11px] text-neutral-400">
                                <span>
                                  Progreso: {tr.completedMatches}/
                                  {tr.totalMatches} partidos
                                </span>
                                <span className="font-bold text-[#FACC15]">
                                  {pct}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#262626]">
                                <div
                                  className="h-full bg-[#FACC15] transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              {tr.championName && (
                                <p className="pt-1 text-xs font-bold text-[#FACC15]">
                                  Campeón: {tr.championName}
                                </p>
                              )}
                            </div>
                          </Link>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Role Links & Auth */}
        <nav className="flex items-center gap-2 sm:gap-3">
          {user?.role === "ORGANIZER" && (
            <Link
              href="/organizador"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#0A0A0A] hover:bg-[#EAB308] transition-colors"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">Panel Organizador</span>
              <span className="sm:hidden">Organizador</span>
            </Link>
          )}
          {user?.role === "COACH" && (
            <Link
              href="/tecnico"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#0A0A0A] hover:bg-[#EAB308] transition-colors"
            >
              <Shield className="h-4 w-4" />
              <span className="hidden sm:inline">Panel Técnico</span>
              <span className="sm:hidden">Técnico</span>
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center gap-2 rounded-xl border border-[#262626] bg-[#141414] px-3 py-1.5">
                <UserIcon className="h-3.5 w-3.5 text-[#FACC15]" />
                <span className="text-xs font-semibold text-white">
                  {user.name}
                </span>
                <span className="rounded-md bg-[#FACC15]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#FACC15]">
                  {user.role === "ORGANIZER" ? "Organizador" : "Técnico"}
                </span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  router.push("/");
                  router.refresh();
                }}
                title="Cerrar sesión"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs font-semibold text-neutral-300 hover:border-red-500/60 hover:text-red-400 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#0A0A0A] hover:bg-[#EAB308] transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>Iniciar sesión</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
