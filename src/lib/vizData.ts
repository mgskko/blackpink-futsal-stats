// Pure data shaping for the Stats › Charts tab (testable, no React).
import type { GoalEvent, Match, MatchQuarter, Player, Result, Roster, Team } from "@/hooks/useFutsalData";
import { getMatchResult, computeMatchAP } from "@/hooks/useFutsalData";
import { computeMatchRatings } from "@/lib/matchRating";

export type R = "승" | "무" | "패";

export interface MatchPoint {
  id: number;
  date: string;
  label: string;
  opp: string;
  gf: number;
  ga: number;
  result: R;
}

/** Club results in date order (intrasquad excluded). */
export function matchSeries(matches: Match[], teams: Team[], results: Result[]): MatchPoint[] {
  return matches
    .filter(m => !m.is_custom)
    .map(m => {
      const mr = getMatchResult(teams, results, m.id);
      if (!mr) return null;
      return {
        id: m.id,
        date: m.date,
        label: m.date.slice(5).replace("-", "."),
        opp: mr.opponentTeam.name,
        gf: mr.ourResult.score_for ?? 0,
        ga: mr.ourResult.score_against ?? 0,
        result: mr.ourResult.result as R,
      };
    })
    .filter((x): x is MatchPoint => !!x)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}

/** Rolling points-per-game (3/1/0) over a `win`-match window. */
export function rollingForm(series: MatchPoint[], win = 5) {
  const pts = series.map(s => (s.result === "승" ? 3 : s.result === "무" ? 1 : 0));
  return series.map((s, i) => {
    const slice = pts.slice(Math.max(0, i - win + 1), i + 1);
    return { label: s.label, ppg: Math.round((slice.reduce((a, b) => a + b, 0) / slice.length) * 100) / 100, result: s.result };
  });
}

export function monthly(series: MatchPoint[]) {
  const map = new Map<string, { month: string; 승: number; 무: number; 패: number; gf: number; ga: number }>();
  series.forEach(s => {
    const k = s.date.slice(0, 7);
    const row = map.get(k) ?? { month: `${Number(k.slice(5))}월`, 승: 0, 무: 0, 패: 0, gf: 0, ga: 0 };
    row[s.result]++;
    row.gf += s.gf;
    row.ga += s.ga;
    map.set(k, row);
  });
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([key, v]) => ({ key, ...v, month: `${key.slice(2, 4)}.${key.slice(5)}` }));
}

/** Scoreline frequency grid, goals capped at `cap` (= "cap+"). */
export function scorelines(series: MatchPoint[], cap = 6) {
  const grid: number[][] = Array.from({ length: cap + 1 }, () => Array(cap + 1).fill(0));
  series.forEach(s => grid[Math.min(cap, s.gf)][Math.min(cap, s.ga)]++);
  return grid;
}

/** Goals scored / conceded by quarter number. */
export function byQuarter(quarters: MatchQuarter[], matchIds: Set<number>) {
  const map = new Map<number, { q: string; scored: number; conceded: number; n: number }>();
  quarters.forEach(q => {
    if (!matchIds.has(q.match_id)) return;
    const l: any = q.lineup;
    if (l && (l.teamA || l.teamB)) return; // intrasquad quarters aren't club goals
    const row = map.get(q.quarter) ?? { q: `${q.quarter}Q`, scored: 0, conceded: 0, n: 0 };
    row.scored += q.score_for || 0;
    row.conceded += q.score_against || 0;
    row.n++;
    map.set(q.quarter, row);
  });
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
}

/** Frequency of a free-text tag (goal type, assist type, build-up), top N + "기타". */
export function tagCounts(events: GoalEvent[], key: "goal_type" | "assist_type" | "build_up_process", top = 7) {
  const map = new Map<string, number>();
  events.forEach(e => {
    const v = (e[key] ?? "").trim();
    if (v) map.set(v, (map.get(v) ?? 0) + 1);
  });
  const sorted = [...map.entries()].sort((a, b) => b[1] - a[1]);
  const head = sorted.slice(0, top).map(([name, value]) => ({ name, value }));
  const rest = sorted.slice(top).reduce((a, [, v]) => a + v, 0);
  return rest ? [...head, { name: "기타", value: rest }] : head;
}

/** How our goals were made: assisted / solo / opponent own goal. */
export function goalSources(events: GoalEvent[], ourTeamIds: Set<number>) {
  let assisted = 0, solo = 0, oppOg = 0;
  events.forEach(e => {
    if (!ourTeamIds.has(e.team_id)) return;
    if (e.is_own_goal) {
      if (!e.goal_player_id) oppOg++;
      return;
    }
    if (e.assist_player_id) assisted++;
    else solo++;
  });
  return { assisted, solo, oppOg, total: assisted + solo + oppOg };
}

/** Cumulative goals across the season for the given players (matches in date order). */
export function scorerRace(playerIds: number[], matches: Match[], rosters: Roster[], events: GoalEvent[]) {
  const ordered = [...matches].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const totals = new Map<number, number>(playerIds.map(id => [id, 0]));
  return ordered.map(m => {
    const row: Record<string, number | string> = { label: m.date.slice(5).replace("-", ".") };
    playerIds.forEach(id => {
      totals.set(id, (totals.get(id) ?? 0) + computeMatchAP(id, m, rosters, events).goals);
      row[String(id)] = totals.get(id)!;
    });
    return row;
  });
}

/** Distribution of every match rating given to the listed players (0.5 buckets). */
export function ratingHistogram(memberIds: Set<number>, matches: Match[], quarters: MatchQuarter[], events: GoalEvent[], rosters: Roster[]) {
  const all: number[] = [];
  matches.forEach(m => {
    computeMatchRatings({
      match: m,
      quarters: quarters.filter(q => q.match_id === m.id),
      goalEvents: events.filter(e => e.match_id === m.id),
      rosters: rosters.filter(r => r.match_id === m.id),
    }).forEach((d, pid) => memberIds.has(pid) && all.push(d.rating));
  });
  const buckets = new Map<string, number>();
  for (let b = 4; b < 10; b += 0.5) buckets.set(b.toFixed(1), 0);
  all.forEach(r => {
    const b = Math.min(9.5, Math.max(4, Math.floor(r * 2) / 2)).toFixed(1);
    buckets.set(b, (buckets.get(b) ?? 0) + 1);
  });
  const mean = all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0;
  return { bins: [...buckets.entries()].map(([bin, count]) => ({ bin, count })), mean, n: all.length };
}

/** Quarters played per player (lineup logs), descending. */
export function quartersPlayed(players: Player[], quarters: MatchQuarter[], matchIds: Set<number>) {
  const ids = new Set(players.map(p => p.id));
  const map = new Map<number, number>();
  quarters.forEach(q => {
    if (!matchIds.has(q.match_id)) return;
    const l: any = q.lineup;
    const units = l && (l.teamA || l.teamB) ? [l.teamA, l.teamB] : [l];
    units.forEach(u =>
      (["GK", "DF", "MF", "FW"] as const).forEach(r => {
        const raw = u?.[r];
        if (raw == null) return;
        (Array.isArray(raw) ? raw : [raw]).map(Number).forEach((id: number) => ids.has(id) && map.set(id, (map.get(id) ?? 0) + 1));
      })
    );
  });
  return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([id, q]) => ({ id, q }));
}
