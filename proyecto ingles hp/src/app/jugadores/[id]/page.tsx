import Link from "next/link";
import { notFound } from "next/navigation";
import { User, Shield } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { aggregatePlayerMatchStats } from "@/lib/stats";
import { FollowButton } from "@/components/FollowButton";

export const dynamic = "force-dynamic";

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const player = await prisma.player.findUnique({
    where: { id },
    include: {
      team: true,
      matchStats: {
        include: {
          match: {
            include: {
              tournament: true,
              homeTeam: true,
              awayTeam: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!player) notFound();

  const stats = aggregatePlayerMatchStats(player.matchStats);

  const statCards = [
    { label: "Goles", value: stats.goals, accent: "text-[#FACC15]" },
    { label: "Asistencias", value: stats.assists, accent: "text-white" },
    { label: "Faltas", value: stats.fouls, accent: "text-neutral-300" },
    { label: "Fueras de lugar", value: stats.offsides, accent: "text-neutral-300" },
    {
      label: "Tarjetas amarillas",
      value: stats.yellowCards,
      accent: "text-yellow-400",
    },
    { label: "Tarjetas rojas", value: stats.redCards, accent: "text-red-400" },
  ];

  return (
    <div className="space-y-8">
      {/* Player Header */}
      <div className="rounded-3xl border border-[#262626] bg-[#141414] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          {player.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={player.photoUrl}
              alt={player.name}
              className="h-20 w-20 rounded-2xl object-cover border-2 border-[#FACC15]"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#FACC15]/60 bg-[#0A0A0A] text-[#FACC15]">
              <User className="h-9 w-9" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              {player.shirtNumber && (
                <span className="rounded-lg bg-[#FACC15] px-2 py-0.5 text-xs font-black text-[#0A0A0A]">
                  #{player.shirtNumber}
                </span>
              )}
              <span className="rounded-lg border border-[#262626] bg-[#0A0A0A] px-2.5 py-0.5 text-xs font-bold text-neutral-300">
                {player.position}
              </span>
            </div>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-black text-white">
              {player.name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-neutral-400">
              <span>Edad: {player.age} años</span>
              <span>·</span>
              <Link
                href={`/equipos/${player.team.id}`}
                className="inline-flex items-center gap-1.5 font-bold text-[#FACC15] hover:underline"
              >
                <Shield className="h-3.5 w-3.5" />
                {player.team.name}
              </Link>
              <span>·</span>
              <span>Partidos registrados: {stats.matchesPlayed}</span>
            </div>
          </div>
        </div>
        <FollowButton entityType="PLAYER" entityId={player.id} />
      </div>

      {/* Individual Statistics Counter */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {statCards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl border border-[#262626] bg-[#141414] p-4 text-center"
          >
            <p className={`text-3xl font-black tabular-nums ${c.accent}`}>
              {c.value}
            </p>
            <p className="mt-1 text-xs font-semibold text-neutral-400">
              {c.label}
            </p>
          </div>
        ))}
      </section>

      {/* Match-by-match stats */}
      <section className="rounded-2xl border border-[#262626] bg-[#141414] overflow-hidden">
        <div className="border-b border-[#262626] px-5 py-4">
          <h2 className="text-base font-extrabold text-white">
            Historial por partido
          </h2>
        </div>
        {player.matchStats.length === 0 ? (
          <div className="p-6 text-sm text-neutral-400">
            Este jugador aún no tiene estadísticas registradas en partidos.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#0A0A0A] text-[11px] uppercase tracking-wider text-neutral-400">
                <tr>
                  <th className="px-4 py-3">Torneo / Partido</th>
                  <th className="px-3 py-3 text-center text-[#FACC15]">Goles</th>
                  <th className="px-3 py-3 text-center">Asist.</th>
                  <th className="px-3 py-3 text-center">Faltas</th>
                  <th className="px-3 py-3 text-center">F. Lugar</th>
                  <th className="px-3 py-3 text-center text-yellow-400">TA</th>
                  <th className="px-3 py-3 text-center text-red-400">TR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262626]">
                {player.matchStats.map((ms) => (
                  <tr key={ms.id} className="hover:bg-[#1C1C1C]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/partidos/${ms.matchId}`}
                        className="font-bold text-white hover:text-[#FACC15]"
                      >
                        {ms.match.homeTeam?.shortName ?? "TBD"}{" "}
                        {ms.match.homeScore ?? "-"} :{" "}
                        {ms.match.awayScore ?? "-"}{" "}
                        {ms.match.awayTeam?.shortName ?? "TBD"}
                      </Link>
                      <p className="text-[11px] text-neutral-400">
                        {ms.match.tournament.name} · {ms.match.roundName}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-[#FACC15] tabular-nums">
                      {ms.goals}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {ms.assists}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {ms.fouls}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">
                      {ms.offsides}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums text-yellow-400">
                      {ms.yellowCards}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums text-red-400">
                      {ms.redCards}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
