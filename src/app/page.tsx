import Link from "next/link";
import {
  Trophy,
  Users,
  Calendar,
  ArrowRight,
  Target,
  Shield,
  Award,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { aggregatePlayerMatchStats } from "@/lib/stats";
import { FollowButton } from "@/components/FollowButton";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [tournaments, teams, players] = await Promise.all([
    prisma.tournament.findMany({
      include: {
        championTeam: true,
        matches: { select: { id: true, status: true } },
        _count: { select: { teams: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.team.findMany({
      include: {
        coach: { select: { name: true } },
        _count: { select: { players: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.player.findMany({
      include: {
        team: { select: { id: true, name: true, shortName: true } },
        matchStats: true,
      },
      take: 24,
    }),
  ]);

  const topPlayers = players
    .map((p) => ({
      ...p,
      stats: aggregatePlayerMatchStats(p.matchStats),
    }))
    .sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists)
    .slice(0, 6);

  return (
    <div className="space-y-10">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-[#262626] bg-[#141414] p-6 sm:p-10">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#FACC15]/10 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#FACC15]/30 bg-[#FACC15]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#FACC15]">
              <Trophy className="h-3.5 w-3.5" />
              Centro Oficial de Torneos y Estadísticas
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
              Gestiona ligas, eliminatorias y{" "}
              <span className="text-[#FACC15]">alineaciones tácticas</span> en
              tiempo real.
            </h1>
            <p className="text-sm sm:text-base text-neutral-300 leading-relaxed">
              Explora tablas de posiciones con desempate por diferencia de gol y
              duelos directos, cuadros de eliminación con ida y vuelta y penaltis,
              estadísticas individuales y pizarra interactiva de titulares.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/auth"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-5 py-3 text-sm font-extrabold text-[#0A0A0A] hover:bg-[#EAB308] transition-colors"
              >
                <span>Comenzar ahora</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#torneos"
                className="inline-flex items-center gap-2 rounded-xl border border-[#262626] bg-[#0A0A0A] px-5 py-3 text-sm font-bold text-white hover:border-[#FACC15]/60 transition-colors"
              >
                Explorar torneos
              </a>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4 shrink-0">
            <div className="rounded-2xl border border-[#262626] bg-[#0A0A0A] p-4 text-center">
              <p className="text-2xl sm:text-3xl font-black text-[#FACC15] tabular-nums">
                {tournaments.length}
              </p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Torneos
              </p>
            </div>
            <div className="rounded-2xl border border-[#262626] bg-[#0A0A0A] p-4 text-center">
              <p className="text-2xl sm:text-3xl font-black text-white tabular-nums">
                {teams.length}
              </p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Equipos
              </p>
            </div>
            <div className="rounded-2xl border border-[#262626] bg-[#0A0A0A] p-4 text-center">
              <p className="text-2xl sm:text-3xl font-black text-white tabular-nums">
                {players.length}
              </p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Jugadores
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Tournaments Section */}
      <section id="torneos" className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
              <Trophy className="h-5 w-5 text-[#FACC15]" />
              Torneos activos y recientes
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400">
              Sigue un torneo para monitorear su progreso desde el menú
              principal.
            </p>
          </div>
        </div>

        {tournaments.length === 0 ? (
          <div className="rounded-2xl border border-[#262626] bg-[#141414] p-8 text-center text-sm text-neutral-400">
            No hay torneos creados todavía. Inicia sesión como Organizador para
            crear el primero.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {tournaments.map((t) => {
              const total = t.matches.length;
              const completed = t.matches.filter(
                (m) => m.status === "COMPLETED"
              ).length;
              const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

              return (
                <div
                  key={t.id}
                  className="group rounded-2xl border border-[#262626] bg-[#141414] p-5 hover:border-[#FACC15]/60 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-[#FACC15]/15 px-2.5 py-1 text-[11px] font-bold text-[#FACC15] uppercase">
                          {t.format === "LEAGUE" ? "Liga" : "Eliminatorias"}
                        </span>
                        <span className="rounded-lg border border-[#262626] bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-bold text-neutral-300">
                          {t.pitchFormat}v{t.pitchFormat}
                        </span>
                        {t.format === "KNOCKOUT" && t.bracketSize && (
                          <span className="rounded-lg border border-[#262626] bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-semibold text-neutral-400">
                            Cuadro {t.bracketSize}
                            {t.isTwoLegged ? " · Ida y vuelta" : ""}
                          </span>
                        )}
                      </div>
                      <FollowButton entityType="TOURNAMENT" entityId={t.id} compact />
                    </div>

                    <Link href={`/torneos/${t.id}`} className="block">
                      <h3 className="text-lg font-extrabold text-white group-hover:text-[#FACC15] transition-colors">
                        {t.name}
                      </h3>
                      {t.description && (
                        <p className="mt-1 text-xs text-neutral-400 line-clamp-2">
                          {t.description}
                        </p>
                      )}
                    </Link>
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-[#FACC15]" />
                        {t._count.teams} equipos
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#FACC15]" />
                        Duración: {t.durationDays} días
                      </span>
                      {t.championTeam && (
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#FACC15]">
                          <Award className="h-3.5 w-3.5" />
                          Campeón: {t.championTeam.name}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-neutral-400">
                        <span>
                          Partidos completados ({completed}/{total})
                        </span>
                        <span className="font-bold text-[#FACC15] tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#262626]">
                        <div
                          className="h-full bg-[#FACC15]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <Link
                      href={`/torneos/${t.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FACC15] hover:underline"
                    >
                      <span>Ver tabla, partidos y estadísticas</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Teams & Top Players */}
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Equipos */}
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#FACC15]" />
            Equipos registrados
          </h2>
          <div className="space-y-2.5">
            {teams.map((team) => (
              <div
                key={team.id}
                className="flex items-center justify-between rounded-2xl border border-[#262626] bg-[#141414] p-3.5 hover:border-[#FACC15]/50 transition-colors"
              >
                <Link
                  href={`/equipos/${team.id}`}
                  className="flex items-center gap-3 min-w-0 flex-1"
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-black text-[#0A0A0A]"
                    style={{ backgroundColor: team.primaryColor }}
                  >
                    {team.shortName}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white hover:text-[#FACC15]">
                      {team.name}
                    </p>
                    <p className="text-xs text-neutral-400">
                      Titulares: {team.startingLineupSize} · Plantilla:{" "}
                      {team._count.players} jugadores · {team.coach.name}
                    </p>
                  </div>
                </Link>
                <FollowButton entityType="TEAM" entityId={team.id} compact />
              </div>
            ))}
          </div>
        </section>

        {/* Top Jugadores */}
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Target className="h-5 w-5 text-[#FACC15]" />
            Jugadores destacados
          </h2>
          <div className="space-y-2.5">
            {topPlayers.map((player) => (
              <div
                key={player.id}
                className="flex items-center justify-between rounded-2xl border border-[#262626] bg-[#141414] p-3.5 hover:border-[#FACC15]/50 transition-colors"
              >
                <Link
                  href={`/jugadores/${player.id}`}
                  className="flex items-center gap-3 min-w-0 flex-1"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#262626] bg-[#0A0A0A] text-xs font-black text-[#FACC15]">
                    {player.shirtNumber ?? "—"}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white hover:text-[#FACC15]">
                      {player.name}
                    </p>
                    <p className="truncate text-xs text-neutral-400">
                      {player.position} · {player.team.name}
                    </p>
                  </div>
                </Link>
                <div className="flex items-center gap-3">
                  <div className="text-right tabular-nums">
                    <span className="block text-sm font-black text-[#FACC15]">
                      {player.stats.goals} G
                    </span>
                    <span className="block text-[10px] text-neutral-400">
                      {player.stats.assists} A
                    </span>
                  </div>
                  <FollowButton
                    entityType="PLAYER"
                    entityId={player.id}
                    compact
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
