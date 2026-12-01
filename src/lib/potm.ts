import { awardProfiles, positionTerms } from "@/lib/awardScore";
import type { RatingGroup } from "@/lib/matchRating";
import { isGuestPlayer } from "@/lib/guests";
import { localISODate } from "@/lib/utils";
import type { Player, Match, Roster, GoalEvent, MatchQuarter, Team, Result } from "@/hooks/useFutsalData";
import { computeMatchAP } from "@/hooks/useFutsalData";
import { computeDataMOM, computeDualDataMOM } from "@/hooks/useMatchAnalysis";
import { computeSeasonRatings } from "@/hooks/useSeasonRating";
import { sportOfMatch } from "@/lib/sport";

/** Football goals are ~2x scarcer than futsal goals, so they weigh double in award scores. */
export const SPORT_GOAL_FACTOR = { futsal: 1, soccer: 2 } as const;

/** Members only: no guests, no non-members, no placeholder accounts. */
export function awardEligible(players: Player[] = []): Player[] {
  return (players ?? []).filter(p => p && (p as any).is_member !== false && !isGuestPlayer(p));
}

/** Same shape as rating v4.1: each extra goal in a match counts 20% less, an assist ≈ 0.85 goal. */
export const ATTACK_EQ = { goalDecay: 0.8, assist: 0.85 };

/** Sport-weighted attacking output per match (goal decay + assists), football ×2. */
export function attackEquivalent(playerId: number, matches: Match[], rosters: Roster[], events: GoalEvent[]) {
  let goals = 0, assists = 0, eq = 0;
  matches.forEach(m => {
    const ap = computeMatchAP(playerId, m, rosters, events);
    const f = SPORT_GOAL_FACTOR[sportOfMatch(m)];
    goals += ap.goals;
    assists += ap.assists;
    let g = 0;
    for (let k = 0; k < ap.goals; k++) g += Math.pow(ATTACK_EQ.goalDecay, k);
    eq += (g + ATTACK_EQ.assist * ap.assists) * f;
  });
  return { goals, assists, eq };
}

/** Data MOM winners per match (one per team in intrasquad games). */
export function dataMomCounts(players: Player[], matches: Match[], teams: Team[], results: Result[], events: GoalEvent[], quarters: MatchQuarter[]) {
  const counts = new Map<number, number>();
  // matches with a lineup log or at least goal events (MOM then follows goals/assists)
  const withQ = new Set([...quarters.map(q => q.match_id), ...events.map(e => e.match_id)]);
  matches.forEach(m => {
    if (!withQ.has(m.id)) return;
    const ids = m.is_custom
      ? (() => { const d = computeDualDataMOM(m.id, players, teams, events, quarters, results, m); return [d.teamA?.playerId, d.teamB?.playerId]; })()
      : [computeDataMOM(m.id, players, teams, events, quarters, results, m)?.playerId];
    ids.forEach(id => id != null && counts.set(id, (counts.get(id) ?? 0) + 1));
  });
  return counts;
}

export interface POTMWinner {
  player: Player;
  goals: number;
  assists: number;
  appearances: number;
  momCount: number;
  rating: number;
  score: number;
  /** on-pitch +/- in the month */
  margin: number;
  group: RatingGroup;
  prefix: string;
  year: number;
  month: number;
  matchCount: number;
}

/**
 * Player of the Month (newest first). A month needs ≥ 2 matches; candidates must play
 * at least half of them. score = (month rating − 6) × 10 + position-adjusted attack × 1.5 + margin above team × 1.5 + clean quarters × 2 + quarters played × 0.2 + Data MOM × 4
 */
/** POTM weights: attack equivalent × 1.5, margin above team × 1.5, clean quarters × 2 (position-adjusted), quarters played × 0.2. */
export const POTM_K = { attack: 1.5, margin: 1.5, clean: 2, quarter: 0.2 };

/** Where an award score comes from (points per component). */
export interface AwardBreakdown {
  rating: number;
  attack: number;
  margin: number;
  clean: number;
  quarters: number;
  mom: number;
  potm?: number;
  apps?: number;
}

export interface POTMEntry {
  player: Player;
  goals: number;
  assists: number;
  appearances: number;
  momCount: number;
  rating: number;
  score: number;
  margin: number;
  group: RatingGroup;
  quarters: number;
  cleanQuarters: number;
  breakdown: AwardBreakdown;
  /** played at least half of the month's matches */
  eligible: boolean;
  rank: number;
}

export interface POTMMonth {
  prefix: string;
  year: number;
  month: number;
  matchCount: number;
  minApps: number;
  /** everyone who played that month, eligible players first by score */
  ranking: POTMEntry[];
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Full Player-of-the-Month table for every month with ≥ 2 played matches (newest first). */
export function computePOTMMonths(
  players: Player[] = [],
  matches: Match[] = [],
  teams: Team[] = [],
  results: Result[] = [],
  rosters: Roster[] = [],
  goalEvents: GoalEvent[] = [],
  allQuarters: MatchQuarter[] = [],
): POTMMonth[] {
  const today = localISODate();
  const elig = awardEligible(players);
  const played = (matches ?? []).filter(m => m?.date && m.date <= today);
  const months = [...new Set(played.map(m => m.date.slice(0, 7)))].sort().reverse();

  return months
    .map(prefix => {
      const monthMatches = played.filter(m => m.date.startsWith(prefix));
      if (monthMatches.length < 2) return null;
      const ids = new Set(monthMatches.map(m => m.id));
      const mRosters = rosters.filter(r => ids.has(r.match_id));
      const mEvents = goalEvents.filter(g => ids.has(g.match_id));
      const mQuarters = allQuarters.filter(q => ids.has(q.match_id));
      const ratings = new Map(computeSeasonRatings(players, monthMatches, mRosters, mEvents, mQuarters).map(r => [r.playerId, r.rating]));
      const moms = dataMomCounts(players, monthMatches, teams, results, mEvents, mQuarters);
      const minApps = Math.max(1, Math.ceil(monthMatches.length / 2));
      const profiles = awardProfiles(monthMatches, mQuarters);

      const ranking: POTMEntry[] = elig
        .map(p => {
          const appearances = new Set(mRosters.filter(r => r.player_id === p.id).map(r => r.match_id)).size;
          const { goals, assists, eq } = attackEquivalent(p.id, monthMatches, mRosters, mEvents);
          const rating = ratings.get(p.id) ?? 0;
          const momCount = moms.get(p.id) ?? 0;
          const prof = profiles.get(p.id);
          const pos = positionTerms(prof, eq, POTM_K);
          const quarters = prof?.quarters ?? 0;
          const breakdown: AwardBreakdown = {
            rating: r1(rating ? (rating - 6) * 10 : 0),
            attack: r1(pos.attack),
            margin: r1(pos.margin),
            clean: r1(pos.clean),
            quarters: r1(quarters * POTM_K.quarter),
            mom: momCount * 4,
          };
          const score = r1(breakdown.rating + breakdown.attack + breakdown.margin + breakdown.clean + breakdown.quarters + breakdown.mom);
          return {
            player: p, goals, assists, appearances, momCount, rating, score, margin: prof?.margin ?? 0, group: pos.group,
            quarters, cleanQuarters: prof?.cleanQuarters ?? 0, breakdown, eligible: appearances >= minApps, rank: 0,
          };
        })
        .filter(e => e.appearances > 0)
        .sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score || b.rating - a.rating);
      let rank = 0;
      ranking.forEach((e, i) => {
        if (!e.eligible) return;
        rank = i > 0 && ranking[i - 1].eligible && ranking[i - 1].score === e.score ? ranking[i - 1].rank : i + 1;
        e.rank = rank;
      });
      const [y, mo] = prefix.split("-");
      return { prefix, year: Number(y), month: Number(mo), matchCount: monthMatches.length, minApps, ranking };
    })
    .filter(Boolean) as POTMMonth[];
}

/** Player of the Month winners (newest first): top eligible score above zero. */
export function computePOTMWinners(
  players: Player[] = [],
  matches: Match[] = [],
  teams: Team[] = [],
  results: Result[] = [],
  rosters: Roster[] = [],
  goalEvents: GoalEvent[] = [],
  allQuarters: MatchQuarter[] = [],
): POTMWinner[] {
  return winnersOf(computePOTMMonths(players, matches, teams, results, rosters, goalEvents, allQuarters));
}

/** Winners from already-computed monthly tables (avoid recomputing). */
export function winnersOf(months: POTMMonth[]): POTMWinner[] {
  return months
    .map(m => {
      const w = m.ranking.find(e => e.eligible && e.score > 0);
      return w ? { ...w, prefix: m.prefix, year: m.year, month: m.month, matchCount: m.matchCount } : null;
    })
    .filter(Boolean) as POTMWinner[];
}
