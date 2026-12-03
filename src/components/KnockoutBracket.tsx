import Link from "next/link";
import { Award } from "lucide-react";

interface BracketMatch {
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
}

export function KnockoutBracket({
  matches,
  isTwoLegged,
}: {
  matches: BracketMatch[];
  isTwoLegged: boolean;
}) {
  if (matches.length === 0) {
    return (
      <div className="rounded-2xl border border-[#262626] bg-[#141414] p-8 text-center text-sm text-neutral-400">
        Aún no se ha generado el cuadro de eliminatorias.
      </div>
    );
  }

  const roundsMap = new Map<number, { name: string; matches: BracketMatch[] }>();
  for (const m of matches) {
    if (!roundsMap.has(m.matchday)) {
      roundsMap.set(m.matchday, {
        name: m.roundName ?? `Ronda ${m.matchday}`,
        matches: [],
      });
    }
    roundsMap.get(m.matchday)!.matches.push(m);
  }

  const rounds = Array.from(roundsMap.entries()).sort((a, b) => a[0] - b[0]);

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-6 min-w-max">
        {rounds.map(([roundNum, round]) => (
          <div key={roundNum} className="w-72 shrink-0 space-y-3">
            <div className="rounded-xl border border-[#262626] bg-[#0A0A0A] px-3.5 py-2 text-center">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#FACC15]">
                {round.name}
              </h3>
            </div>

            <div className="space-y-3">
              {round.matches.map((m) => {
                const hasLeg2 =
                  isTwoLegged &&
                  m.leg2HomeScore !== null &&
                  m.leg2AwayScore !== null;
                const homeDisplay = hasLeg2
                  ? (m.homeScore ?? 0) + (m.leg2AwayScore ?? 0)
                  : m.homeScore;
                const awayDisplay = hasLeg2
                  ? (m.awayScore ?? 0) + (m.leg2HomeScore ?? 0)
                  : m.awayScore;

                return (
                  <Link
                    key={m.id}
                    href={`/partidos/${m.id}`}
                    className="block rounded-xl border border-[#262626] bg-[#141414] p-3 hover:border-[#FACC15] transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`truncate font-bold ${
                          m.winnerTeamId && m.winnerTeamId === m.homeTeam?.id
                            ? "text-[#FACC15]"
                            : "text-white"
                        }`}
                      >
                        {m.homeTeam ? m.homeTeam.name : "Por definir"}
                      </span>
                      <span className="ml-2 font-black tabular-nums text-white">
                        {homeDisplay ?? "-"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`truncate font-bold ${
                          m.winnerTeamId && m.winnerTeamId === m.awayTeam?.id
                            ? "text-[#FACC15]"
                            : "text-white"
                        }`}
                      >
                        {m.awayTeam ? m.awayTeam.name : "Por definir"}
                      </span>
                      <span className="ml-2 font-black tabular-nums text-white">
                        {awayDisplay ?? "-"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#262626] pt-1.5 text-[10px] text-neutral-400">
                      <span>
                        {isTwoLegged && m.homeScore !== null
                          ? `Ida ${m.homeScore}-${m.awayScore}${
                              hasLeg2
                                ? ` · Vuelta ${m.leg2HomeScore}-${m.leg2AwayScore}`
                                : " (Pend. vuelta)"
                            }`
                          : m.status === "COMPLETED"
                            ? "Finalizado"
                            : "Programado"}
                      </span>
                      {m.decidedByPenalties && (
                        <span className="inline-flex items-center gap-1 font-bold text-[#FACC15]">
                          <Award className="h-3 w-3" />
                          Pen. {m.homePenalties}-{m.awayPenalties}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
