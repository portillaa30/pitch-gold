import Link from "next/link";
import { notFound } from "next/navigation";
import { Shield, Users, Trophy, Calendar } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { aggregatePlayerMatchStats } from "@/lib/stats";
import { FollowButton } from "@/components/FollowButton";

export const dynamic = "force-dynamic";

export default async function TeamDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const team = await prisma.team.findUnique({
    where: { id },
    include: {
      coach: { select: { name: true } },
      players: {
        include: { matchStats: true },
        orderBy: [{ position: "asc" }, { name: "asc" }],
      },
      tournamentEntries: { include: { tournament: true } },
      homeMatches: {
        include: { homeTeam: true, awayTeam: true, tournament: true },
      },
      awayMatches: {
        include: { homeTeam: true, awayTeam: true, tournament: true },
      },
    },
  });

  if (!team) notFound();

  const playersWithStats = team.players.map((p) => ({
    ...p,
    stats: aggregatePlayerMatchStats(p.matchStats),
  }));

  const matches = [...team.homeMatches, ...team.awayMatches].sort(
    (a, b) => b.matchday - a.matchday
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="rounded-3xl border border-[#262626] bg-[#141414] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-black text-[#0A0A0A] shadow-lg"
            style={{ backgroundColor: team.primaryColor }}
          >
            {team.shortName}
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              {team.name}
            </h1>
            <p className="text-sm text-neutral-400 mt-1">
              Director Técnico:{" "}
              <span className="text-white font-semibold">{team.coach.name}</span>{" "}
              · Formato titular:{" "}
              <span className="text-[#FACC15] font-bold">
                {team.startingLineupSize} jugadores en cancha
              </span>{" "}
              · Plantilla inscrita:{" "}
              <span className="text-white font-semibold">
                {team.players.length} jugadores
              </span>
            </p>
          </div>
        </div>
        <FollowButton entityType="TEAM" entityId={team.id} />
      </div>

      {/* Squad Roster & Stats */}
      <section className="rounded-2xl border border-[#262626] bg-[#141414] overflow-hidden">
        <div className="border-b border-[#262626] px-5 py-4 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Users className="h-4 w-4 text-[#FACC15]" />
            Plantilla de jugadores ({playersWithStats.length})
          </h2>
          <span className="text-xs text-neutral-400">
            Sin límite de inscritos · Titulares por partido:{" "}
            {team.startingLineupSize}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#0A0A0A] text-[11px] uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="px-4 py-3">Dorsal</th>
                <th className="px-4 py-3">Jugador</th>
                <th className="px-4 py-3">Posición</th>
                <th className="px-4 py-3 text-center">Edad</th>
                <th className="px-3 py-3 text-center text-[#FACC15]">Goles</th>
                <th className="px-3 py-3 text-center">Asist.</th>
                <th className="px-3 py-3 text-center">Faltas</th>
                <th className="px-3 py-3 text-center">F. Lugar</th>
                <th className="px-3 py-3 text-center text-yellow-400">TA</th>
                <th className="px-3 py-3 text-center text-red-400">TR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262626]">
              {playersWithStats.map((p) => (
                <tr key={p.id} className="hover:bg-[#1C1C1C] transition-colors">
                  <td className="px-4 py-3 font-bold text-[#FACC15] tabular-nums">
                    {p.shirtNumber ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/jugadores/${p.id}`}
                      className="font-bold text-white hover:text-[#FACC15]"
                    >
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-neutral-300">{p.position}</td>
                  <td className="px-4 py-3 text-center tabular-nums text-neutral-400">
                    {p.age}
                  </td>
                  <td className="px-3 py-3 text-center font-extrabold text-[#FACC15] tabular-nums">
                    {p.stats.goals}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums">
                    {p.stats.assists}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums text-neutral-400">
                    {p.stats.fouls}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums text-neutral-400">
                    {p.stats.offsides}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums text-yellow-400">
                    {p.stats.yellowCards}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums text-red-400">
                    {p.stats.redCards}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tournaments & Matches */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#262626] bg-[#141414] p-5 space-y-3">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#FACC15]" />
            Torneos inscritos
          </h2>
          {team.tournamentEntries.length === 0 ? (
            <p className="text-xs text-neutral-400">
              Aún no participa en ningún torneo.
            </p>
          ) : (
            team.tournamentEntries.map((te) => (
              <Link
                key={te.id}
                href={`/torneos/${te.tournament.id}`}
                className="block rounded-xl border border-[#262626] bg-[#0A0A0A] p-3 hover:border-[#FACC15]"
              >
                <p className="text-sm font-bold text-white">
                  {te.tournament.name}
                </p>
                <p className="text-xs text-neutral-400">
                  {te.tournament.format === "LEAGUE" ? "Liga" : "Eliminatorias"}{" "}
                  · {te.tournament.pitchFormat}v{te.tournament.pitchFormat}
                </p>
              </Link>
            ))
          )}
        </section>

        <section className="rounded-2xl border border-[#262626] bg-[#141414] p-5 space-y-3">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#FACC15]" />
            Partidos y alineaciones
          </h2>
          {matches.length === 0 ? (
            <p className="text-xs text-neutral-400">Sin partidos asignados.</p>
          ) : (
            matches.map((m) => (
              <Link
                key={m.id}
                href={`/partidos/${m.id}`}
                className="flex items-center justify-between rounded-xl border border-[#262626] bg-[#0A0A0A] p-3 hover:border-[#FACC15]"
              >
                <div>
                  <p className="text-[11px] text-[#FACC15] font-bold">
                    {m.tournament.name} · {m.roundName}
                  </p>
                  <p className="text-sm font-bold text-white">
                    {m.homeTeam?.name ?? "Por definir"} vs{" "}
                    {m.awayTeam?.name ?? "Por definir"}
                  </p>
                </div>
                <span className="rounded-lg bg-[#141414] border border-[#262626] px-2.5 py-1 text-xs font-extrabold text-white tabular-nums">
                  {m.status === "COMPLETED"
                    ? `${m.homeScore} - ${m.awayScore}`
                    : "Ver / Alineación"}
                </span>
              </Link>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
