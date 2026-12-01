import { awardProfiles, positionTerms } from "@/lib/awardScore";
import type { RatingGroup } from "@/lib/matchRating";
import { isGuestPlayer } from "@/lib/guests";
import { localISODate } from "@/lib/utils";
import type { Player, Match, Roster, GoalEvent, MatchQuarter, Team, Result } from "@/hooks/useFutsalData";
import { computeMatchAP } from "@/hooks/useFutsalData";
import { computeDataMOM, computeDualDataMOM, scorePlayersForMatch } from "@/hooks/useMatchAnalysis";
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

export interface MomVote { match_id: number; voted_player_id: number }

/**
 * Official MOM of one match:
 * - MOM votes exist (members' votes, or the admin's manual pick which replaces them) → most votes;
 *   a tie goes to whoever ranks higher in the Data MOM order, then the lower id
 * - otherwise → Data MOM (top match rating; one per team in intrasquad games)
 */
export function officialMom(
  m: Match, players: Player[], teams: Team[], results: Result[], events: GoalEvent[], quarters: MatchQuarter[], votes: MomVote[] = [],
): { playerIds: number[]; source: "vote" | "data" } {
  const guests = new Set(players.filter(isGuestPlayer).map(p => p.id));
  const mine = votes.filter(v => v.match_id === m.id && !guests.has(v.voted_player_id));
  if (mine.length) {
    const tally = new Map<number, number>();
    mine.forEach(v => tally.set(v.voted_player_id, (tally.get(v.voted_player_id) ?? 0) + 1));
    const top = Math.max(...tally.values());
    const tied = [...tally.entries()].filter(([, n]) => n === top).map(([id]) => id);
    if (tied.length > 1) {
      const order = scorePlayersForMatch(m.id, players, teams, events, quarters, results, undefined, m).map(r => r.playerId);
      const rank = (id: number) => { const i = order.indexOf(id); return i < 0 ? 1e6 + id : i; };
      tied.sort((a, b) => rank(a) - rank(b));
    }
    return { playerIds: [tied[0]], source: "vote" };
  }
  const dataIds = m.is_custom
    ? (() => { const d = computeDualDataMOM(m.id, players, teams, events, quarters, results, m); return [d.teamA?.playerId, d.teamB?.playerId].filter((x): x is number => x != null); })()
    : [computeDataMOM(m.id, players, teams, events, quarters, results, m)?.playerId].filter((x): x is number => x != null);
  return { playerIds: dataIds, source: "data" };
}

/** Official MOM count per player (votes/admin pick first, Data MOM otherwise). */
export function dataMomCounts(players: Player[], matches: Match[], teams: Team[], results: Result[], events: GoalEvent[], quarters: MatchQuarter[], votes: MomVote[] = []) {
  const counts = new Map<number, number>();
  // matches with a lineup log, goal events or MOM votes
  const withData = new Set([...quarters.map(q => q.match_id), ...events.map(e => e.match_id), ...votes.map(v => v.match_id)]);
  matches.forEach(m => {
    if (!withData.has(m.id)) return;
    officialMom(m, players, teams, results, events, quarters, votes).playerIds.forEach(id => counts.set(id, (counts.get(id) ?? 0) + 1));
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
  momVotes: MomVote[] = [],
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
      const moms = dataMomCounts(players, monthMatches, teams, results, mEvents, mQuarters, momVotes.filter(v => ids.has(v.match_id)));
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
  momVotes: MomVote[] = [],
): POTMWinner[] {
  return winnersOf(computePOTMMonths(players, matches, teams, results, rosters, goalEvents, allQuarters, momVotes));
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
