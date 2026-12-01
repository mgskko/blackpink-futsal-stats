import { useMomVotes } from "@/hooks/useSquadTable";
import type { RatingGroup } from "@/lib/matchRating";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import type { GoalEvent, Match, MatchQuarter, Player, Result, Roster, Team } from "@/hooks/useFutsalData";
import { computeBallonDor, computeSeasonTitles, type TitleKind } from "@/lib/awards";
import { computePOTMMonths, winnersOf } from "@/lib/potm";
import AwardRankingSheet, { type AwardRow } from "@/components/stats/AwardRankingSheet";
import { ChevronRight } from "lucide-react";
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
  const { data: momVotes = [] } = useMomVotes();
  const [sheet, setSheet] = useState<{ kind: "ballon"; year: number } | { kind: "potm"; prefix: string } | null>(null);

  const data = useMemo(() => {
    const months = computePOTMMonths(players, matches, teams, results, rosters, goalEvents, quarters, momVotes);
    const potm = winnersOf(months);
    const ballon = computeBallonDor(players, matches, teams, results, rosters, goalEvents, quarters, potm, momVotes);
    const titles = computeSeasonTitles(players, matches, rosters, goalEvents).filter(t => t.scope !== "custom");
    const years = [...new Set(titles.filter(t => t.year).map(t => t.year!))].sort((a, b) => b - a);
    return { ballon, potm, months, titles, years };
  }, [players, matches, teams, results, rosters, goalEvents, quarters, momVotes]);

  const cur = data.ballon[0];
  const past = data.ballon.slice(1);
  const top = cur?.entries.slice(0, 5) ?? [];
  const maxScore = Math.max(1, ...top.map(e => e.score));
  const Name = ({ id, size = 28 }: { id: number; size?: number }) => {
    const p = byId.get(id);
    return (
      <button onClick={e => { e.stopPropagation(); navigate(`/player/${id}`); }} className="flex min-w-0 items-center gap-2 text-left">
        {p && <PlayerAvatar player={p} size={size} />}
        <span className="truncate text-[13px] font-bold">{nameOf(id)}</span>
      </button>
    );
  };

  const sheetData = (() => {
    if (!sheet) return null;
    if (sheet.kind === "ballon") {
      const season = data.ballon.find(b => b.year === sheet.year);
      if (!season) return null;
      const rows: AwardRow[] = season.entries.map(e => ({
        playerId: e.playerId, rank: e.rank, eligible: true, score: e.score, rating: e.rating, group: e.group, apps: e.apps,
        goals: e.goals, assists: e.assists, margin: e.margin, quarters: e.quarters, cleanQuarters: e.cleanQuarters, mom: e.mom, potm: e.potm, breakdown: e.breakdown,
        note: e.reliability < 1 ? L(`신뢰도 ${Math.round(e.reliability * 100)}% — 시즌 경기의 40% 미만 출전이라 평점 점수가 줄었어요`, `Reliability ${Math.round(e.reliability * 100)}% — under 40% of the season's matches, rating points scaled down`) : undefined,
      }));
      return {
        title: L(`🏆 ${season.year} 발롱도르`, `🏆 ${season.year} Ballon d'Or`),
        subtitle: L(`${season.matches}경기 · ${rows.length}명 · 선수를 누르면 점수 구성이 보여요`, `${season.matches} matches · ${rows.length} players · tap a player for the breakdown`),
        rows, accent: "amber" as const,
      };
    }
    const m = data.months.find(x => x.prefix === sheet.prefix);
    if (!m) return null;
    const rows: AwardRow[] = m.ranking.map(e => ({
      playerId: e.player.id, rank: e.rank, eligible: e.eligible, score: e.score, rating: e.rating, group: e.group, apps: e.appearances, appsOf: m.matchCount,
      goals: e.goals, assists: e.assists, margin: e.margin, quarters: e.quarters, cleanQuarters: e.cleanQuarters, mom: e.momCount, breakdown: e.breakdown,
      note: e.eligible ? undefined : L(`출전 부족 — ${m.minApps}경기 이상 뛰어야 후보가 돼요`, `Not enough apps — needs ${m.minApps}+`),
    }));
    return {
      title: L(`📅 ${m.year}년 ${m.month}월 이달의 선수`, `📅 ${m.year}.${String(m.month).padStart(2, "0")} Player of the Month`),
      subtitle: L(`${m.matchCount}경기 · ${m.minApps}경기 이상 출전 시 후보 · 선수를 누르면 점수 구성`, `${m.matchCount} matches · ${m.minApps}+ apps to qualify · tap for breakdown`),
      rows, accent: "pink" as const,
    };
  })();

  if (!cur && !data.potm.length && !data.titles.length) {
    return <div className="surface rounded-2xl px-6 py-12 text-center text-sm text-muted-foreground">{L("아직 수상 기록이 없어요.", "No honours yet.")}</div>;
  }

  return (
    <div className="space-y-3">
      {cur && (
        <Section title={L(`🏆 ${cur.year} 발롱도르 레이스`, `🏆 ${cur.year} Ballon d'Or race`)} sub={L(`${cur.matches}경기 기준 · 평점 · 포지션별 공격포인트·마진·무실점 · MOM · 이달의 선수`, `${cur.matches} matches · rating, position-weighted G/A, margin, clean quarters, awards`)}>
          {top[0] && (
            <Tilt3D max={8} wrapperClassName="px-3" className="rounded-2xl">
              <div role="button" tabIndex={0} onClick={() => setSheet({ kind: "ballon", year: cur.year })} onKeyDown={e => e.key === "Enter" && setSheet({ kind: "ballon", year: cur.year })} className="relative cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-br from-amber-400/25 via-amber-500/10 to-transparent p-4 ring-1 ring-amber-400/40">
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
              <div key={e.playerId} onClick={() => setSheet({ kind: "ballon", year: cur.year })} className="flex cursor-pointer items-center gap-3 px-4 py-2 transition-colors hover:bg-white/[0.03]">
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
          <button onClick={() => setSheet({ kind: "ballon", year: cur.year })} className="flex w-full items-center justify-center gap-1 border-t border-white/[0.05] py-2.5 text-xs font-bold text-amber-300">
            {L(`전체 순위 · 점수 구성 보기 (${cur.entries.length}명)`, `Full table & breakdown (${cur.entries.length})`)} <ChevronRight size={13} />
          </button>
          {past.length > 0 && (
            <div className="mt-1 border-t border-white/[0.06] px-4 py-3">
              <div className="mb-2 text-[11px] font-bold text-muted-foreground">{L("역대 발롱도르", "Past winners")}</div>
              <div className="space-y-2">
                {past.map(s => (
                  <button key={s.year} onClick={() => setSheet({ kind: "ballon", year: s.year })} className="flex w-full items-center gap-3 rounded-xl py-1 text-left transition-colors hover:bg-white/[0.03]">
                    <span className="w-10 font-num text-[13px] font-extrabold text-amber-300">{s.year}</span>
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      {byId.get(s.entries[0].playerId) && <PlayerAvatar player={byId.get(s.entries[0].playerId)!} size={24} />}
                      <span className="truncate text-[13px] font-bold">{nameOf(s.entries[0].playerId)}</span>
                    </div>
                    <span className="font-num text-[11px] text-muted-foreground">⚽{s.entries[0].goals} 🅰{s.entries[0].assists}</span>
                    <ChevronRight size={13} className="text-muted-foreground" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </Section>
      )}

      {data.potm.length > 0 && (
        <Section title={L("📅 이달의 선수", "📅 Player of the Month")} sub={L("월 2경기 이상 · 절반 이상 출전 · 달을 누르면 전체 순위", "Months with 2+ matches · played at least half · tap a month for the full table")}>
          <div className="divide-y divide-white/[0.05]">
            {(allPotm ? data.potm : data.potm.slice(0, 6)).map((w, i) => (
              <div key={w.prefix} onClick={() => setSheet({ kind: "potm", prefix: w.prefix })} className="flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.03]">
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
                <ChevronRight size={14} className="shrink-0 text-muted-foreground" />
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
      {sheetData && (
        <AwardRankingSheet
          open={!!sheet}
          onOpenChange={v => !v && setSheet(null)}
          title={sheetData.title}
          subtitle={sheetData.subtitle}
          rows={sheetData.rows}
          players={byId}
          nameOf={nameOf}
          isEn={isEn}
          accent={sheetData.accent}
        />
      )}
    </div>
  );
}
