import type { RatingGroup } from "@/lib/matchRating";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import type { GoalEvent, Match, MatchQuarter, Player, Result, Roster, Team } from "@/hooks/useFutsalData";
import { computeBallonDor, computeSeasonTitles, type TitleKind } from "@/lib/awards";
import { computePOTMWinners } from "@/lib/potm";
import PlayerAvatar from "@/components/player/PlayerAvatar";
import RatingBadge from "@/components/player/RatingBadge";
import Reveal3D from "@/components/fx/Reveal3D";
import Tilt3D from "@/components/fx/Tilt3D";
const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`);
/** sport-neutral position word (awards mix futsal and football seasons) */
const POS: Record<RatingGroup, [string, string]> = { GK: ["골키퍼", "GK"], DF: ["수비", "DEF"], FB: ["풀백", "FB"], DM: ["수비형 미드", "DM"], MF: ["미드", "MID"], AM: ["공격형 미드", "AM"], W: ["윙", "W"], FW: ["공격", "FWD"] };

interface Props {
  players: Player[];
  matches: Match[];
  teams: Team[];
  results: Result[];
  rosters: Roster[];
  goalEvents: GoalEvent[];
  quarters: MatchQuarter[];
  isEn: boolean;
  nameOf: (id: number) => string;
}

const KIND: Record<TitleKind, [string, string, string, string]> = {
  goals: ["⚽", "득점왕", "Top scorer", "골"],
  assists: ["🅰️", "도움왕", "Assists", "도움"],
  ap: ["💥", "공포왕", "G+A", "공포"],
  apps: ["🏟️", "출석왕", "Apps", "경기"],
};

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <Reveal3D>
      <section className="surface overflow-hidden rounded-2xl">
        <div className="px-4 pb-2 pt-3.5">
          <h3 className="text-[15px] font-bold" style={{ fontFamily: "inherit" }}>{title}</h3>
          {sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>}
        </div>
        {children}
      </section>
    </Reveal3D>
  );
}

/** Stats › 수상: Ballon d'Or race & winners, Player of the Month history, season and all-time titles. */
export default function HonorsTab({ players, matches, teams, results, rosters, goalEvents, quarters, isEn, nameOf }: Props) {
  const navigate = useNavigate();
  const L = (ko: string, en: string) => (isEn ? en : ko);
  const byId = useMemo(() => new Map(players.map(p => [p.id, p])), [players]);
  const [allPotm, setAllPotm] = useState(false);

  const data = useMemo(() => {
    const ballon = computeBallonDor(players, matches, teams, results, rosters, goalEvents, quarters);
    const potm = computePOTMWinners(players, matches, teams, results, rosters, goalEvents, quarters);
    const titles = computeSeasonTitles(players, matches, rosters, goalEvents).filter(t => t.scope !== "custom");
    const years = [...new Set(titles.filter(t => t.year).map(t => t.year!))].sort((a, b) => b - a);
    return { ballon, potm, titles, years };
  }, [players, matches, teams, results, rosters, goalEvents, quarters]);

  const cur = data.ballon[0];
  const past = data.ballon.slice(1);
  const top = cur?.entries.slice(0, 5) ?? [];
  const maxScore = Math.max(1, ...top.map(e => e.score));
  const Name = ({ id, size = 28 }: { id: number; size?: number }) => {
    const p = byId.get(id);
    return (
      <button onClick={() => navigate(`/player/${id}`)} className="flex min-w-0 items-center gap-2 text-left">
        {p && <PlayerAvatar player={p} size={size} />}
        <span className="truncate text-[13px] font-bold">{nameOf(id)}</span>
      </button>
    );
  };

  if (!cur && !data.potm.length && !data.titles.length) {
    return <div className="surface rounded-2xl px-6 py-12 text-center text-sm text-muted-foreground">{L("아직 수상 기록이 없어요.", "No honours yet.")}</div>;
  }

  return (
    <div className="space-y-3">
      {cur && (
        <Section title={L(`🏆 ${cur.year} 발롱도르 레이스`, `🏆 ${cur.year} Ballon d'Or race`)} sub={L(`${cur.matches}경기 기준 · 평점 · 포지션별 공격포인트·마진·무실점 · MOM · 이달의 선수`, `${cur.matches} matches · rating, position-weighted G/A, margin, clean quarters, awards`)}>
          {top[0] && (
            <Tilt3D max={8} wrapperClassName="px-3" className="rounded-2xl">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-400/25 via-amber-500/10 to-transparent p-4 ring-1 ring-amber-400/40">
                <div className="text-[10px] font-black uppercase tracking-[0.16em] text-amber-300">{L("현재 1위", "Leader")}</div>
                <div className="mt-1 flex items-center gap-3">
                  {byId.get(top[0].playerId) && <PlayerAvatar player={byId.get(top[0].playerId)!} size={56} ring />}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[19px] font-extrabold">{nameOf(top[0].playerId)}</div>
                    <div className="font-num text-[11px] text-muted-foreground">
                      {POS[top[0].group][isEn ? 1 : 0]} · {top[0].apps}{L("경기", " apps")} · ⚽{top[0].goals} · 🅰{top[0].assists} · ±{signed(top[0].margin)} · 👑{top[0].mom}{top[0].potm ? ` · 📅${top[0].potm}` : ""}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-num text-2xl font-black text-amber-300">{top[0].score.toFixed(1)}</div>
                    {top[0].rating > 0 && <RatingBadge value={top[0].rating} size="sm" />}
                  </div>
                </div>
              </div>
            </Tilt3D>
          )}
          <div className="mt-2 divide-y divide-white/[0.05]">
            {top.slice(1).map((e, i) => (
              <div key={e.playerId} className="flex items-center gap-3 px-4 py-2">
                <span className="w-4 text-center font-num text-xs font-bold text-muted-foreground">{i + 2}</span>
                <div className="min-w-0 flex-1">
                  <Name id={e.playerId} />
                  <div className="truncate pl-0.5 font-num text-[10px] text-muted-foreground">{POS[e.group][isEn ? 1 : 0]} · ⚽{e.goals} 🅰{e.assists} · ±{signed(e.margin)}</div>
                </div>
                <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-muted min-[380px]:block">
                  <motion.div className="h-full rounded-full bg-amber-400" initial={{ width: 0 }} whileInView={{ width: `${(e.score / maxScore) * 100}%` }} viewport={{ once: true }} />
                </div>
                <span className="w-10 text-right font-num text-[13px] font-extrabold">{e.score.toFixed(1)}</span>
              </div>
            ))}
          </div>
          {past.length > 0 && (
            <div className="mt-1 border-t border-white/[0.06] px-4 py-3">
              <div className="mb-2 text-[11px] font-bold text-muted-foreground">{L("역대 발롱도르", "Past winners")}</div>
              <div className="space-y-2">
                {past.map(s => (
                  <div key={s.year} className="flex items-center gap-3">
                    <span className="w-10 font-num text-[13px] font-extrabold text-amber-300">{s.year}</span>
                    <div className="min-w-0 flex-1"><Name id={s.entries[0].playerId} size={24} /></div>
                    <span className="font-num text-[11px] text-muted-foreground">⚽{s.entries[0].goals} 🅰{s.entries[0].assists}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Section>
      )}

      {data.potm.length > 0 && (
        <Section title={L("📅 이달의 선수", "📅 Player of the Month")} sub={L("월 2경기 이상 · 그 달 절반 이상 출전 · 평점·공격포인트·Data MOM", "Months with 2+ matches · played at least half · rating, G/A, POTM")}>
          <div className="divide-y divide-white/[0.05]">
            {(allPotm ? data.potm : data.potm.slice(0, 6)).map((w, i) => (
              <div key={w.prefix} className="flex items-center gap-3 px-4 py-2.5">
                <div className={`flex w-12 shrink-0 flex-col items-center rounded-lg py-1 ${i === 0 ? "bg-primary/15 text-primary" : "bg-secondary/60"}`}>
                  <span className="font-num text-[10px] font-bold opacity-70">{w.year}</span>
                  <span className="font-num text-[15px] font-black leading-none">{w.month}{L("월", "")}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <Name id={w.player.id} />
                  <div className="mt-0.5 font-num text-[10px] text-muted-foreground">
                    {w.appearances}/{w.matchCount}{L("경기", " apps")} · ⚽{w.goals} · 🅰{w.assists} · ±{signed(w.margin)}{w.momCount ? ` · 👑${w.momCount}` : ""}
                  </div>
                </div>
                {w.rating > 0 && <RatingBadge value={w.rating} size="sm" />}
              </div>
            ))}
          </div>
          {data.potm.length > 6 && (
            <button onClick={() => setAllPotm(v => !v)} className="w-full border-t border-white/[0.05] py-2.5 text-xs font-bold text-primary">
              {allPotm ? L("접기", "Show less") : L(`전체 ${data.potm.length}개월 보기`, `All ${data.potm.length} months`)}
            </button>
          )}
        </Section>
      )}

      {data.titles.length > 0 && (
        <Section title={L("👑 시즌 타이틀", "👑 Season titles")} sub={L("정회원 기준 · 동률은 공동 수상 · 자체전 제외", "Members only · ties share · intrasquad excluded")}>
          {[{ key: "career", label: L("종합 (전체 기간)", "All-time"), year: undefined as number | undefined }, ...data.years.map(y => ({ key: String(y), label: L(`${y} 시즌`, `${y} season`), year: y }))].map(row => {
            const ts = data.titles.filter(t => (row.year ? t.scope === "year" && t.year === row.year : t.scope === "career"));
            if (!ts.length) return null;
            return (
              <div key={row.key} className="border-t border-white/[0.05] px-4 py-3">
                <div className={`mb-2 text-[12px] font-black ${row.year ? "text-muted-foreground" : "text-amber-300"}`}>{row.label}</div>
                <div className="grid grid-cols-2 gap-2">
                  {(["goals", "assists", "ap", "apps"] as TitleKind[]).map(kind => {
                    const winners = ts.filter(t => t.kind === kind);
                    const [emoji, ko, en, unit] = KIND[kind];
                    return (
                      <div key={kind} className="rounded-xl bg-black/15 px-3 py-2">
                        <div className="text-[10px] font-bold text-muted-foreground">{emoji} {L(ko, en)}</div>
                        {winners.length ? (
                          <>
                            <div className="mt-0.5 truncate text-[13px] font-extrabold">{winners.map(w => nameOf(w.playerId)).join(", ")}</div>
                            <div className="font-num text-[11px] text-muted-foreground">{winners[0].value}{L(unit, "")}</div>
                          </>
                        ) : (
                          <div className="mt-0.5 text-[12px] text-muted-foreground">-</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </Section>
      )}
    </div>
  );
}
