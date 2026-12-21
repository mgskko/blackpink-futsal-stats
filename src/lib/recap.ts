import { computeMatchRatings } from "@/lib/matchRating";
import { guestIdSet, isGuestPlayer } from "@/lib/guests";
import { partnerCombos } from "@/lib/combos";
import { slotLabel } from "@/lib/positions";
import type { GoalEvent, Match, MatchQuarter, Player, Result, Roster, Team } from "@/hooks/useFutsalData";

/**
 * The member's year, as a story (the data behind the Instagram-style recap).
 * Pure: everything here is derived from the club's records, so it can be unit-tested
 * and rendered on the device without another round trip.
 */

export interface RecapMatch {
  id: number;
  date: string;
  opponent: string;
  scoreFor: number | null;
  scoreAgainst: number | null;
  outcome: Outcome | null;
  rating: number;
  goals: number;
  assists: number;
  quarters: number;
}
export type Outcome = "win" | "draw" | "loss";

export interface RecapRank {
  /** 1-based place among members who played this year */
  place: number;
  of: number;
}

export interface Recap {
  year: string;
  playerId: number;
  name: string;
  /** matches the member played */
  apps: number;
  /** matches the club played that year */
  clubMatches: number;
  attendanceRank: RecapRank | null;
  goals: number;
  assists: number;
  ap: number;
  apRank: RecapRank | null;
  /** 0 when the member never played */
  rating: number;
  ratingRank: RecapRank | null;
  quarters: number;
  cleanSheetQuarters: number;
  mom: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  /** goal difference of the matches played */
  margin: number;
  /** attack points per month, Jan..Dec */
  byMonth: number[];
  /** month with the most attack points (1-12), null when nothing was scored */
  bestMonth: number | null;
  bestMonthAp: number;
  /** highest-rated match */
  bestMatch: RecapMatch | null;
  /** most-played detailed position, e.g. "L-DM" with a Korean label */
  position: { code: string; label: string; quarters: number } | null;
  /** teammate they combined with most (either direction) */
  partner: { playerId: number; name: string; goals: number } | null;
  /** longest run of consecutive club matches attended */
  attendStreak: number;
  /** longest run of own appearances with at least one attack point */
  apStreak: number;
  /** one-line summary used on the closing card */
  headline: string;
  /** true when there is enough to show a recap at all */
  hasData: boolean;
}

const MONTHS = 12;

/** The club's matches for `year` that have already been played, oldest first. */
export function yearMatches(matches: Match[], year: string, today: string): Match[] {
  return matches
    .filter(m => m?.date?.startsWith(`${year}-`) && m.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}

function outcomeOf(teams: Team[], results: Result[], match: Match, playerTeamId: number | null): Outcome | null {
  const mine = playerTeamId != null
    ? results.find(r => r.match_id === match.id && r.team_id === playerTeamId)
    : (() => {
        const ours = teams.find(t => t.match_id === match.id && t.is_ours);
        return ours ? results.find(r => r.match_id === match.id && r.team_id === ours.id) : undefined;
      })();
  if (!mine) return null;
  if (mine.result === "승") return "win";
  if (mine.result === "패") return "loss";
  if (mine.result === "무") return "draw";
  const f = mine.score_for ?? 0;
  const a = mine.score_against ?? 0;
  return f > a ? "win" : f < a ? "loss" : "draw";
}

/** 1-based place of `value` in a list of values, highest first; ties share the better place. */
function rankOf(value: number, all: number[]): RecapRank | null {
  if (!all.length || value <= 0) return null;
  const better = all.filter(v => v > value).length;
  return { place: better + 1, of: all.length };
}

function longestRun(flags: boolean[]): number {
  let best = 0;
  let run = 0;
  for (const f of flags) {
    run = f ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}

function headlineOf(r: Omit<Recap, "headline">): string {
  if (!r.hasData) return `${r.year}년, 다음 시즌을 기다리는 중`;
  if (r.mom >= 3) return `${r.year}년의 해결사`;
  if (r.ratingRank?.place === 1) return `${r.year}년 최고 평점`;
  if (r.apRank?.place === 1) return `${r.year}년 공격포인트 1위`;
  if (r.attendanceRank?.place === 1) return `${r.year}년 개근왕`;
  if (r.goals >= 10) return `${r.goals}골을 넣은 해`;
  if (r.assists >= 10) return `${r.assists}도움을 깐 해`;
  if (r.cleanSheetQuarters >= 10) return `${r.cleanSheetQuarters}쿼터를 잠근 해`;
  if (r.apps >= r.clubMatches * 0.7 && r.clubMatches >= 5) return `거의 매 경기 함께한 해`;
  if (r.ap > 0) return `${r.ap}개의 공격포인트를 남긴 해`;
  return `${r.apps}경기를 함께한 해`;
}

export interface RecapInput {
  playerId: number;
  year: string;
  /** club-wide records; matches may include other years and future fixtures */
  players: Player[];
  matches: Match[];
  teams: Team[];
  results: Result[];
  rosters: Roster[];
  goalEvents: GoalEvent[];
  quarters: MatchQuarter[];
  /** official MOM per match (match id → player id) */
  momByMatch?: Map<number, number>;
  /** admin rating overrides, keyed `${matchId}:${playerId}` */
  overrideKeyed?: Map<string, number>;
  /** today in local ISO form, so future fixtures never count */
  today: string;
}

/** Builds one member's year story. Guests (용병N) never get a recap. */
export function buildRecap(input: RecapInput): Recap {
  const { playerId, year, players, teams, results, rosters, goalEvents, quarters, today } = input;
  const momByMatch = input.momByMatch ?? new Map<number, number>();
  const overrideKeyed = input.overrideKeyed ?? new Map<string, number>();
  const me = players.find(p => p.id === playerId);
  const name = me?.name ?? "";
  const guestIds = guestIdSet(players);
  const isGuest = !me || isGuestPlayer(me);

  const yMatches = yearMatches(input.matches, year, today);
  const yIds = new Set(yMatches.map(m => m.id));
  const yRosters = rosters.filter(r => yIds.has(r.match_id));
  const yEvents = goalEvents.filter(g => yIds.has(g.match_id));
  const yQuarters = quarters.filter(q => yIds.has(q.match_id));

  // per-match ratings for everyone, once
  const detailByMatch = new Map<number, ReturnType<typeof computeMatchRatings>>();
  for (const m of yMatches) {
    const overrides = new Map<number, number>();
    overrideKeyed.forEach((v, k) => {
      const [mid, pid] = k.split(":").map(Number);
      if (mid === m.id) overrides.set(pid, v);
    });
    detailByMatch.set(
      m.id,
      computeMatchRatings({
        match: m,
        quarters: yQuarters.filter(q => q.match_id === m.id),
        goalEvents: yEvents.filter(g => g.match_id === m.id),
        rosters: yRosters.filter(r => r.match_id === m.id),
        overrides,
        guestIds,
      }),
    );
  }

  // club-wide totals, so the member can be placed against the rest of the squad
  const members = players.filter(p => !isGuestPlayer(p));
  const totals = new Map<number, { apps: number; ap: number; ratings: number[] }>();
  members.forEach(p => totals.set(p.id, { apps: 0, ap: 0, ratings: [] }));
  for (const m of yMatches) {
    const details = detailByMatch.get(m.id);
    details?.forEach((d, pid) => {
      const t = totals.get(pid);
      if (!t) return;
      t.apps++;
      t.ap += d.goals + d.assists;
      t.ratings.push(d.rating);
    });
  }
  const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
  const appsAll = [...totals.values()].map(t => t.apps).filter(v => v > 0);
  const apAll = [...totals.values()].map(t => t.ap).filter(v => v > 0);
  const ratingAll = [...totals.values()].filter(t => t.apps > 0).map(t => Number(mean(t.ratings).toFixed(2)));

  // ── my matches ──
  const mine: RecapMatch[] = [];
  const byMonth = Array.from({ length: MONTHS }, () => 0);
  let quartersPlayed = 0;
  let cleanSheetQuarters = 0;
  let margin = 0;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let mom = 0;
  const slotCount = new Map<string, number>();
  const attended: boolean[] = [];

  for (const m of yMatches) {
    const d = detailByMatch.get(m.id)?.get(playerId);
    attended.push(!!d);
    if (!d) continue;
    const myTeamId = yRosters.find(r => r.match_id === m.id && r.player_id === playerId)?.team_id ?? null;
    const outcome = outcomeOf(teams, results, m, myTeamId);
    const sides = teams.filter(t => t.match_id === m.id);
    const oppName = m.is_custom
      ? "자체전"
      : sides.find(t => !t.is_ours)?.name ?? "상대팀";
    const res = myTeamId != null ? results.find(r => r.match_id === m.id && r.team_id === myTeamId) : undefined;
    const ours = sides.find(t => t.is_ours);
    const fallback = ours ? results.find(r => r.match_id === m.id && r.team_id === ours.id) : undefined;
    const row = res ?? fallback;

    mine.push({
      id: m.id,
      date: m.date,
      opponent: oppName,
      scoreFor: row?.score_for ?? null,
      scoreAgainst: row?.score_against ?? null,
      outcome,
      rating: d.rating,
      goals: d.goals,
      assists: d.assists,
      quarters: d.quartersPlayed,
    });

    const month = Number(m.date.slice(5, 7));
    if (month >= 1 && month <= MONTHS) byMonth[month - 1] += d.goals + d.assists;
    quartersPlayed += d.quartersPlayed;
    if (d.cleanSheet) cleanSheetQuarters += d.quartersPlayed;
    if (row) margin += (row.score_for ?? 0) - (row.score_against ?? 0);
    if (outcome === "win") wins++;
    else if (outcome === "draw") draws++;
    else if (outcome === "loss") losses++;
    if (momByMatch.get(m.id) === playerId) mom++;
    if (d.slot) slotCount.set(d.slot, (slotCount.get(d.slot) ?? 0) + d.quartersPlayed);
  }

  const goals = mine.reduce((s, x) => s + x.goals, 0);
  const assists = mine.reduce((s, x) => s + x.assists, 0);
  const ap = goals + assists;
  const apps = mine.length;
  const rating = apps ? Number(mean(mine.map(x => x.rating)).toFixed(2)) : 0;
  const decided = wins + draws + losses;

  const bestMatch = mine.length
    ? [...mine].sort((a, b) => b.rating - a.rating || b.goals + b.assists - (a.goals + a.assists) || b.date.localeCompare(a.date))[0]
    : null;

  const bestSlot = [...slotCount.entries()].sort((a, b) => b[1] - a[1])[0];
  const partners = partnerCombos(yEvents, playerId, new Set(members.map(p => p.id)), 1);
  const top = partners[0];
  const partnerName = top ? players.find(p => p.id === top.partnerId)?.name ?? "" : "";

  const bestMonthIdx = byMonth.reduce((best, v, i) => (v > byMonth[best] ? i : best), 0);
  const bestMonthAp = byMonth[bestMonthIdx] ?? 0;

  const base: Omit<Recap, "headline"> = {
    year,
    playerId,
    name,
    apps,
    clubMatches: yMatches.length,
    attendanceRank: isGuest ? null : rankOf(apps, appsAll),
    goals,
    assists,
    ap,
    apRank: isGuest ? null : rankOf(ap, apAll),
    rating,
    ratingRank: isGuest ? null : rankOf(rating, ratingAll),
    quarters: quartersPlayed,
    cleanSheetQuarters,
    mom,
    wins,
    draws,
    losses,
    winRate: decided ? Math.round((wins / decided) * 100) : 0,
    margin,
    byMonth,
    bestMonth: bestMonthAp > 0 ? bestMonthIdx + 1 : null,
    bestMonthAp,
    bestMatch,
    position: bestSlot ? { code: bestSlot[0], label: slotLabel(bestSlot[0], false) || bestSlot[0], quarters: bestSlot[1] } : null,
    partner: top && top.total > 0 ? { playerId: top.partnerId, name: partnerName, goals: top.total } : null,
    attendStreak: longestRun(attended),
    apStreak: longestRun(mine.map(x => x.goals + x.assists > 0)),
    hasData: !isGuest && apps > 0,
  };

  return { ...base, headline: headlineOf(base) };
}

// ── which scenes this member's story is made of ──

export type SceneKind =
  | "intro"
  | "apps"
  | "attack"
  | "bestMatch"
  | "rating"
  | "mom"
  | "partner"
  | "position"
  | "record"
  | "card";

/** Scenes in order, skipping the ones this member has nothing to show for. */
export function recapScenes(r: Recap): SceneKind[] {
  const out: SceneKind[] = ["intro", "apps"];
  if (r.ap > 0) out.push("attack");
  if (r.bestMatch) out.push("bestMatch");
  if (r.rating > 0) out.push("rating");
  if (r.mom > 0) out.push("mom");
  if (r.partner) out.push("partner");
  if (r.position) out.push("position");
  if (r.wins + r.draws + r.losses > 0) out.push("record");
  out.push("card");
  return out;
}

export const MONTH_LABEL = (m: number) => `${m}월`;
