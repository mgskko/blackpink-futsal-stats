import { Fragment, useMemo } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ReferenceLine,
  ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from "recharts";
import type { GoalEvent, Match, MatchQuarter, Player, Result, Roster, Team } from "@/hooks/useFutsalData";
import { computeNonDuplicatedAP } from "@/hooks/useFutsalData";
import ChartCard, { VizTooltip } from "@/components/viz/ChartCard";
import { useVizColors } from "@/components/viz/useVizColors";
import {
  byQuarter, goalSources, matchSeries, monthly, quartersPlayed, ratingHistogram, rollingForm, scorelines, scorerRace, tagCounts,
} from "@/lib/vizData";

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

const AX = { fontSize: 10 };

/** Text ink that stays readable on a given fill (relative luminance). */
function inkOn(hex: string) {
  const m = hex.replace("#", "").match(/.{2}/g);
  if (!m) return "#fff";
  const [r, g, b] = m.map(x => parseInt(x, 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.35 ? "#0b1020" : "#ffffff";
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h2 className="px-1 pt-2 text-[12px] font-black uppercase tracking-[0.14em] text-muted-foreground" style={{ fontFamily: "inherit" }}>{title}</h2>
      {children}
    </div>
  );
}

export default function ChartsTab({ players, matches, teams, results, rosters, goalEvents, quarters, isEn, nameOf }: Props) {
  const c = useVizColors();
  const L = (ko: string, en: string) => (isEn ? en : ko);
  const tick = { ...AX, fill: c.axis };
  const grid = <CartesianGrid stroke={c.grid} vertical={false} />;
  const res = (r: string) => (isEn ? (r === "승" ? "W" : r === "패" ? "L" : "D") : r);

  const d = useMemo(() => {
    const ids = new Set(matches.map(m => m.id));
    const series = matchSeries(matches, teams, results);
    const ourTeamIds = new Set(teams.filter(t => t.is_ours && ids.has(t.match_id) && !matches.find(m => m.id === t.match_id)?.is_custom).map(t => t.id));
    const clubEvents = goalEvents.filter(g => ids.has(g.match_id) && !matches.find(m => m.id === g.match_id)?.is_custom);
    const memberIds = new Set(players.map(p => p.id));
    const ap = players
      .map(p => {
        const a = computeNonDuplicatedAP(p.id, matches, rosters, goalEvents, ids);
        const apps = new Set(rosters.filter(r => r.player_id === p.id && ids.has(r.match_id)).map(r => r.match_id)).size;
        return { id: p.id, name: nameOf(p.id), goals: a.goals, assists: a.assists, apps };
      })
      .filter(x => x.apps > 0);
    const teamGoals = ap.reduce((s, x) => s + x.goals, 0);
    const top3 = [...ap].sort((a, b) => b.goals - a.goals).slice(0, 3).filter(x => x.goals > 0);
    return {
      series,
      recent: series.slice(-20).map(s => ({ ...s, gaNeg: -s.ga })),
      form: rollingForm(series, 5),
      months: monthly(series),
      grid: scorelines(series, 6),
      quarters: byQuarter(quarters, ids),
      sources: goalSources(clubEvents, ourTeamIds),
      goalTypes: tagCounts(clubEvents.filter(e => !e.is_own_goal), "goal_type"),
      assistTypes: tagCounts(clubEvents.filter(e => e.assist_player_id), "assist_type"),
      buildUp: tagCounts(clubEvents, "build_up_process"),
      ap,
      share: [...ap].filter(x => x.goals > 0).sort((a, b) => b.goals - a.goals).slice(0, 8).map(x => ({ name: x.name, pct: teamGoals ? Math.round((x.goals / teamGoals) * 1000) / 10 : 0, goals: x.goals })),
      top3,
      race: top3.length ? scorerRace(top3.map(x => x.id), matches, rosters, goalEvents) : [],
      ratings: ratingHistogram(memberIds, matches, quarters, goalEvents, rosters),
      qp: quartersPlayed(players, quarters, ids).slice(0, 10).map(x => ({ name: nameOf(x.id), q: x.q })),
    };
  }, [players, matches, teams, results, rosters, goalEvents, quarters, nameOf]);

  if (d.series.length === 0 && d.ap.length === 0) {
    return <div className="surface rounded-2xl px-6 py-12 text-center text-sm text-muted-foreground">{L("차트를 그릴 기록이 아직 없어요.", "No data to chart yet.")}</div>;
  }

  const seriesColors = [c["1"], c["2"], c["3"]];
  const maxCell = Math.max(1, ...d.grid.flat());
  const seq = [c["seq-0"], c["seq-1"], c["seq-2"], c["seq-3"], c["seq-4"]];
  const HBar = ({ data, color }: { data: { name: string; value: number }[]; color: string }) => (
    <ResponsiveContainer width="100%" height={Math.max(120, data.length * 30)}>
      <BarChart data={data} layout="vertical" margin={{ left: 4, right: 28, top: 4, bottom: 4 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" width={76} tick={tick} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: c.grid, opacity: 0.4 }} content={<VizTooltip />} />
        <Bar dataKey="value" name={L("횟수", "Count")} fill={color} radius={[0, 4, 4, 0]} maxBarSize={18}>
          <LabelList dataKey="value" position="right" style={{ fontSize: 11, fill: c.axis, fontWeight: 700 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );

  return (
    <div className="space-y-4">
      {/* ── TEAM FLOW ── */}
      <Group title={L("팀 흐름", "Team flow")}>
        {d.recent.length > 0 && (
          <ChartCard
            isEn={isEn}
            title={L("경기별 득점 · 실점", "Goals for & against by match")}
            subtitle={L(`최근 ${d.recent.length}경기 · 위는 득점, 아래는 실점`, `Last ${d.recent.length} matches · up = scored, down = conceded`)}
            legend={[{ label: L("득점", "Scored"), color: c.win }, { label: L("실점", "Conceded"), color: c.loss }]}
            table={{ head: [L("날짜", "Date"), L("상대", "Opp."), L("득", "GF"), L("실", "GA"), L("결과", "Res.")], rows: d.recent.map(s => [s.date, s.opp, s.gf, s.ga, res(s.result)]) }}
          >
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={d.recent} stackOffset="sign" margin={{ left: -18, right: 6, top: 8, bottom: 0 }}>
                {grid}
                <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={14} />
                <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} tickFormatter={v => String(Math.abs(v))} />
                <ReferenceLine y={0} stroke={c.axis} strokeOpacity={0.4} />
                <Tooltip cursor={{ fill: c.grid, opacity: 0.4 }} content={({ active, payload, label }) => active && payload?.length ? (
                  <VizTooltip active label={`${label} · vs ${(payload[0].payload as { opp: string }).opp}`} payload={[
                    { name: L("득점", "Scored"), value: (payload[0].payload as { gf: number }).gf, color: c.win },
                    { name: L("실점", "Conceded"), value: (payload[0].payload as { ga: number }).ga, color: c.loss },
                  ]} />
                ) : null} />
                <Bar dataKey="gf" name={L("득점", "Scored")} stackId="s" fill={c.win} radius={[4, 4, 0, 0]} maxBarSize={14} />
                <Bar dataKey="gaNeg" name={L("실점", "Conceded")} stackId="s" fill={c.loss} radius={[4, 4, 0, 0]} maxBarSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {d.form.length > 2 && (
          <ChartCard
            isEn={isEn}
            delay={0.03}
            title={L("폼 그래프", "Form")}
            subtitle={L("최근 5경기 평균 승점 (승 3 · 무 1 · 패 0)", "Rolling 5-match points per game (W3 D1 L0)")}
            kpi={<span className="font-num text-lg font-extrabold">{d.form[d.form.length - 1].ppg.toFixed(2)}</span>}
            table={{ head: [L("날짜", "Date"), "PPG", L("결과", "Res.")], rows: d.form.map(f => [f.label, f.ppg, res(f.result)]) }}
          >
            <ResponsiveContainer width="100%" height={170}>
              <AreaChart data={d.form} margin={{ left: -22, right: 8, top: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="formFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={c["1"]} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={c["1"]} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                {grid}
                <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
                <YAxis domain={[0, 3]} ticks={[0, 1, 2, 3]} tick={tick} axisLine={false} tickLine={false} />
                <Tooltip content={<VizTooltip format={v => v.toFixed(2)} />} />
                <Area type="monotone" dataKey="ppg" name="PPG" stroke={c["1"]} strokeWidth={2} fill="url(#formFill)" dot={false} activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {d.months.length > 0 && (
          <ChartCard
            isEn={isEn}
            delay={0.06}
            title={L("월별 전적", "Results by month")}
            legend={[{ label: L("승", "W"), color: c.win }, { label: L("무", "D"), color: c.draw }, { label: L("패", "L"), color: c.loss }]}
            table={{ head: [L("월", "Month"), L("승", "W"), L("무", "D"), L("패", "L"), L("득", "GF"), L("실", "GA")], rows: d.months.map(m => [m.month, m.승, m.무, m.패, m.gf, m.ga]) }}
          >
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={d.months} margin={{ left: -22, right: 6, top: 8, bottom: 0 }}>
                {grid}
                <XAxis dataKey="month" tick={tick} axisLine={false} tickLine={false} />
                <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip cursor={{ fill: c.grid, opacity: 0.4 }} content={<VizTooltip />} />
                {(["승", "무", "패"] as const).map((k, i) => (
                  <Bar key={k} dataKey={k} name={res(k)} stackId="r" fill={[c.win, c.draw, c.loss][i]} stroke={c.surface} strokeWidth={2} maxBarSize={22} radius={k === "패" ? [4, 4, 0, 0] : 0}>
                    <LabelList dataKey={k} position="center" style={{ fontSize: 10, fill: "#fff", fontWeight: 800 }} formatter={(v: number) => (v ? v : "")} />
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {d.series.length > 0 && (
          <ChartCard
            isEn={isEn}
            delay={0.09}
            title={L("스코어 분포", "Scorelines")}
            subtitle={L("가로: 우리 득점 · 세로: 실점 · 진할수록 자주 나온 스코어", "Across: our goals · down: conceded · darker = more frequent")}
            table={{ head: [L("스코어", "Score"), L("경기 수", "Matches")], rows: d.grid.flatMap((row, gf) => row.map((n, ga) => [`${gf}${gf === 6 ? "+" : ""} : ${ga}${ga === 6 ? "+" : ""}`, n])).filter(r => (r[1] as number) > 0) }}
          >
            <div className="px-2">
              <div className="grid gap-[2px]" style={{ gridTemplateColumns: `20px repeat(7, 1fr)` }}>
                <span />
                {d.grid.map((_, gf) => <span key={gf} className="text-center font-num text-[10px] text-muted-foreground">{gf}{gf === 6 ? "+" : ""}</span>)}
                {d.grid[0].map((_, ga) => (
                  <Fragment key={`r${ga}`}>
                    <span className="flex items-center font-num text-[10px] text-muted-foreground">{ga}{ga === 6 ? "+" : ""}</span>
                    {d.grid.map((row, gf) => {
                      const n = row[ga];
                      const step = n === 0 ? 0 : Math.min(4, 1 + Math.floor((n / maxCell) * 3.999));
                      return (
                        <span
                          key={`${gf}-${ga}`}
                          title={`${gf} : ${ga} — ${n}${L("경기", " matches")}`}
                          className="flex aspect-square items-center justify-center rounded-[4px] font-num text-[10px] font-bold"
                          style={{ background: seq[step], color: n ? inkOn(seq[step]) : c.axis }}
                        >
                          {n || ""}
                        </span>
                      );
                    })}
                  </Fragment>
                ))}
              </div>
            </div>
          </ChartCard>
        )}
      </Group>

      {/* ── SCORING PATTERNS ── */}
      <Group title={L("득점 패턴", "Scoring patterns")}>
        {d.quarters.length > 0 && (
          <ChartCard
            isEn={isEn}
            title={L("쿼터별 득점 · 실점", "Goals by quarter")}
            legend={[{ label: L("득점", "Scored"), color: c.win }, { label: L("실점", "Conceded"), color: c.loss }]}
            table={{ head: [L("쿼터", "Quarter"), L("득점", "Scored"), L("실점", "Conceded"), L("쿼터 수", "Quarters")], rows: d.quarters.map(q => [q.q, q.scored, q.conceded, q.n]) }}
          >
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={d.quarters} barGap={2} margin={{ left: -22, right: 6, top: 12, bottom: 0 }}>
                {grid}
                <XAxis dataKey="q" tick={tick} axisLine={false} tickLine={false} />
                <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip cursor={{ fill: c.grid, opacity: 0.4 }} content={<VizTooltip />} />
                <Bar dataKey="scored" name={L("득점", "Scored")} fill={c.win} radius={[4, 4, 0, 0]} maxBarSize={20}>
                  <LabelList dataKey="scored" position="top" style={{ fontSize: 10, fill: c.axis, fontWeight: 700 }} />
                </Bar>
                <Bar dataKey="conceded" name={L("실점", "Conceded")} fill={c.loss} radius={[4, 4, 0, 0]} maxBarSize={20}>
                  <LabelList dataKey="conceded" position="top" style={{ fontSize: 10, fill: c.axis, fontWeight: 700 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {d.sources.total > 0 && (
          <ChartCard isEn={isEn} delay={0.03} title={L("골은 어떻게 나왔나", "How our goals came")} subtitle={L(`기록된 ${d.sources.total}골 기준`, `${d.sources.total} logged goals`)}>
            <div className="space-y-2 px-2 pt-1">
              <div className="flex h-9 overflow-hidden rounded-lg">
                {[
                  { k: L("어시스트 골", "Assisted"), v: d.sources.assisted, col: c["1"] },
                  { k: L("단독 골", "Solo"), v: d.sources.solo, col: c["2"] },
                  { k: L("상대 자책골", "Opp. own goal"), v: d.sources.oppOg, col: c["3"] },
                ].filter(x => x.v).map((x, i, arr) => (
                  <div key={x.k} title={`${x.k} ${x.v}`} className="flex items-center justify-center font-num text-[12px] font-extrabold text-white" style={{ width: `${(x.v / d.sources.total) * 100}%`, background: x.col, marginRight: i < arr.length - 1 ? 2 : 0 }}>
                    {x.v / d.sources.total >= 0.09 ? `${Math.round((x.v / d.sources.total) * 100)}%` : ""}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                {[
                  [L("어시스트 골", "Assisted"), d.sources.assisted, c["1"]],
                  [L("단독 골", "Solo"), d.sources.solo, c["2"]],
                  [L("상대 자책골", "Opp. own goal"), d.sources.oppOg, c["3"]],
                ].map(([k, v, col]) => (
                  <span key={k as string} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: col as string }} />{k} <b className="font-num text-foreground">{v as number}</b></span>
                ))}
              </div>
            </div>
          </ChartCard>
        )}

        {d.goalTypes.length > 0 && (
          <ChartCard isEn={isEn} delay={0.06} title={L("골 유형", "Goal types")} table={{ head: [L("유형", "Type"), L("골", "Goals")], rows: d.goalTypes.map(x => [x.name, x.value]) }}>
            <HBar data={d.goalTypes} color={c["1"]} />
          </ChartCard>
        )}
        {d.assistTypes.length > 0 && (
          <ChartCard isEn={isEn} delay={0.06} title={L("어시스트 유형", "Assist types")} table={{ head: [L("유형", "Type"), L("도움", "Assists")], rows: d.assistTypes.map(x => [x.name, x.value]) }}>
            <HBar data={d.assistTypes} color={c["1"]} />
          </ChartCard>
        )}
        {d.buildUp.length > 0 && (
          <ChartCard isEn={isEn} delay={0.06} title={L("득점 과정", "Build-up")} table={{ head: [L("과정", "Phase"), L("골", "Goals")], rows: d.buildUp.map(x => [x.name, x.value]) }}>
            <HBar data={d.buildUp} color={c["1"]} />
          </ChartCard>
        )}
      </Group>

      {/* ── PLAYERS ── */}
      <Group title={L("선수 분석 · 정회원", "Players · members")}>
        {d.race.length > 1 && (
          <ChartCard
            isEn={isEn}
            title={L("득점왕 레이스", "Golden Boot race")}
            subtitle={L("상위 3명 누적 골", "Cumulative goals, top 3")}
            legend={d.top3.map((p, i) => ({ label: `${p.name} ${p.goals}`, color: seriesColors[i], shape: "line" as const }))}
            table={{ head: [L("날짜", "Date"), ...d.top3.map(p => p.name)], rows: d.race.map(r => [r.label as string, ...d.top3.map(p => r[String(p.id)] as number)]) }}
          >
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={d.race} margin={{ left: -22, right: 10, top: 10, bottom: 0 }}>
                {grid}
                <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
                <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<VizTooltip />} />
                {d.top3.map((p, i) => (
                  <Line key={p.id} type="stepAfter" dataKey={String(p.id)} name={p.name} stroke={seriesColors[i]} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {d.ap.length > 2 && (
          <ChartCard
            isEn={isEn}
            delay={0.03}
            title={L("골 · 도움 맵", "Goals vs assists")}
            subtitle={L("점 크기 = 출전 경기 · 오른쪽 위일수록 공격 기여가 큼", "Dot size = appearances · top-right = most productive")}
            table={{ head: [L("선수", "Player"), L("골", "G"), L("도움", "A"), L("경기", "Apps")], rows: [...d.ap].sort((a, b) => b.goals + b.assists - a.goals - a.assists).map(x => [x.name, x.goals, x.assists, x.apps]) }}
          >
            <ResponsiveContainer width="100%" height={230}>
              <ScatterChart margin={{ left: -18, right: 16, top: 12, bottom: 4 }}>
                <CartesianGrid stroke={c.grid} />
                <XAxis type="number" dataKey="goals" name={L("골", "Goals")} tick={tick} axisLine={false} tickLine={false} allowDecimals={false} />
                <YAxis type="number" dataKey="assists" name={L("도움", "Assists")} tick={tick} axisLine={false} tickLine={false} allowDecimals={false} />
                <ZAxis type="number" dataKey="apps" range={[40, 260]} />
                <Tooltip content={({ active, payload }) => active && payload?.length ? (
                  <VizTooltip active label={(payload[0].payload as { name: string }).name} payload={[
                    { name: L("골", "Goals"), value: (payload[0].payload as { goals: number }).goals, color: c["1"] },
                    { name: L("도움", "Assists"), value: (payload[0].payload as { assists: number }).assists, color: c["1"] },
                    { name: L("경기", "Apps"), value: (payload[0].payload as { apps: number }).apps, color: c["1"] },
                  ]} />
                ) : null} />
                <Scatter data={d.ap} fill={c["1"]} fillOpacity={0.75} stroke={c.surface} strokeWidth={2}>
                  <LabelList dataKey="name" position="top" style={{ fontSize: 10, fill: c.axis }} formatter={(v: string) => ([...d.ap].sort((a, b) => b.goals + b.assists - a.goals - a.assists).slice(0, 5).some(x => x.name === v) ? v : "")} />
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {d.share.length > 0 && (
          <ChartCard isEn={isEn} delay={0.06} title={L("팀 득점 지분", "Share of team goals")} subtitle={L("정회원 득점 합계 대비 %", "% of members' goals")} table={{ head: [L("선수", "Player"), "%", L("골", "Goals")], rows: d.share.map(x => [x.name, x.pct, x.goals]) }}>
            <ResponsiveContainer width="100%" height={Math.max(140, d.share.length * 30)}>
              <BarChart data={d.share} layout="vertical" margin={{ left: 4, right: 48, top: 4, bottom: 4 }}>
                <XAxis type="number" hide domain={[0, "dataMax"]} />
                <YAxis type="category" dataKey="name" width={64} tick={tick} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: c.grid, opacity: 0.4 }} content={<VizTooltip format={v => `${v}%`} />} />
                <Bar dataKey="pct" name={L("지분", "Share")} fill={c["1"]} radius={[0, 4, 4, 0]} maxBarSize={18}>
                  {d.share.map((_, i) => <Cell key={i} fillOpacity={i === 0 ? 1 : 0.55} />)}
                  <LabelList dataKey="pct" position="right" style={{ fontSize: 11, fill: c.axis, fontWeight: 700 }} formatter={(v: number) => `${v}%`} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {d.ratings.n > 0 && (
          <ChartCard
            isEn={isEn}
            delay={0.06}
            title={L("평점 분포", "Rating distribution")}
            subtitle={L(`정회원 경기 평점 ${d.ratings.n}개`, `${d.ratings.n} member match ratings`)}
            kpi={<span className="text-right"><span className="block font-num text-lg font-extrabold leading-none">{d.ratings.mean.toFixed(2)}</span><span className="text-[10px] text-muted-foreground">{L("평균", "mean")}</span></span>}
            table={{ head: [L("구간", "Bin"), L("횟수", "Count")], rows: d.ratings.bins.map(b => [`${b.bin}–${(Number(b.bin) + 0.5).toFixed(1)}`, b.count]) }}
          >
            <ResponsiveContainer width="100%" height={170}>
              <BarChart data={d.ratings.bins} barCategoryGap={2} margin={{ left: -22, right: 6, top: 14, bottom: 0 }}>
                {grid}
                <XAxis dataKey="bin" tick={tick} axisLine={false} tickLine={false} interval={1} />
                <YAxis tick={tick} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip cursor={{ fill: c.grid, opacity: 0.4 }} content={<VizTooltip />} />
                <ReferenceLine x={(Math.floor(d.ratings.mean * 2) / 2).toFixed(1)} stroke={c.axis} strokeDasharray="0" label={{ value: L("평균", "mean"), position: "top", fill: c.axis, fontSize: 10 }} />
                <Bar dataKey="count" name={L("횟수", "Count")} fill={c["1"]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {d.qp.length > 0 && (
          <ChartCard isEn={isEn} delay={0.06} title={L("출전 쿼터 TOP 10", "Quarters played, top 10")} table={{ head: [L("선수", "Player"), L("쿼터", "Quarters")], rows: d.qp.map(x => [x.name, x.q]) }}>
            <HBar data={d.qp.map(x => ({ name: x.name, value: x.q }))} color={c["1"]} />
          </ChartCard>
        )}
      </Group>
    </div>
  );
}
