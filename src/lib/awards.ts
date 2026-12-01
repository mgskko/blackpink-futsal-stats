import type { RatingGroup } from "@/lib/matchRating";
import { awardProfiles, positionTerms } from "@/lib/awardScore";
import { localISODate } from "@/lib/utils";
import type { Player, Match, Roster, GoalEvent, Team, Result, MatchQuarter } from "@/hooks/useFutsalData";
import { computeNonDuplicatedAP } from "@/hooks/useFutsalData";
import { computePOTMWinners, awardEligible, attackEquivalent, dataMomCounts, type AwardBreakdown, type POTMWinner, type MomVote } from "@/lib/potm";
import { computeSeasonRatings } from "@/hooks/useSeasonRating";

export type TitleKind = "goals" | "assists" | "ap" | "apps";
export type TitleScope = "career" | "year" | "custom";

export interface SeasonTitle {
  playerId: number;
  kind: TitleKind;
  scope: TitleScope;
  year?: number;
  value: number;
}

/** Awards are members-only (see awardEligible). */
export const eligiblePlayers = awardEligible;

function tally(scopeMatches: Match[], rosters: Roster[], goalEvents: GoalEvent[], players: Player[]) {
  const ids = new Set(scopeMatches.map(m => m.id));
  const scopedRosters = rosters.filter(r => ids.has(r.match_id));
  const scopedEvents = goalEvents.filter(g => ids.has(g.match_id));
  const goals = new Map<number, number>(), assists = new Map<number, number>(), apps = new Map<number, number>(), ap = new Map<number, number>();
  players.forEach(p => {
    const x = computeNonDuplicatedAP(p.id, scopeMatches, scopedRosters, scopedEvents);
    if (x.goals) goals.set(p.id, x.goals);
    if (x.assists) assists.set(p.id, x.assists);
    if (x.goals + x.assists) ap.set(p.id, x.goals + x.assists);
    const n = new Set(scopedRosters.filter(r => r.player_id === p.id).map(r => r.match_id)).size;
    if (n) apps.set(p.id, n);
  });
  return { goals, assists, ap, apps };
}

function topEntries(m: Map<number, number>) {
  const top = Math.max(0, ...m.values());
  return top > 0 ? [...m.entries()].filter(([, v]) => v === top) : [];
}

/** All Bunnies season titles across career / yearly / intrasquad scopes. Ties all win. */
export function computeSeasonTitles(
  players: Player[] = [],
  matches: Match[] = [],
  rosters: Roster[] = [],
  goalEvents: GoalEvent[] = [],
): SeasonTitle[] {
  const today = localISODate();
  const played = (matches ?? []).filter(m => m?.date && m.date <= today);
  const elig = eligiblePlayers(players);
  const out: SeasonTitle[] = [];

  const push = (scope: TitleScope, year: number | undefined, t: ReturnType<typeof tally>) => {
    (["goals", "assists", "ap", "apps"] as TitleKind[]).forEach(kind => {
      topEntries(t[kind]).forEach(([playerId, value]) => out.push({ playerId, kind, scope, year, value }));
    });
  };

  push("career", undefined, tally(played, rosters, goalEvents, elig));

  const years = [...new Set(played.map(m => Number(m.date.slice(0, 4))))].sort((a, b) => b - a);
  years.forEach(y => {
    const ym = played.filter(m => Number(m.date.slice(0, 4)) === y);
    push("year", y, tally(ym, rosters, goalEvents, elig));
    const custom = ym.filter(m => m.is_custom);
    if (custom.length > 0) push("custom", y, tally(custom, rosters, goalEvents, elig));
  });

  return out;
}

export interface BallonDorEntry {
  playerId: number;
  goals: number;
  assists: number;
  apps: number;
  potm: number;
  mom: number;
  rating: number;
  cleanSheets: number;
  /** on-pitch +/- over the season */
  margin: number;
  group: RatingGroup;
  quarters: number;
  cleanQuarters: number;
  /** reliability (0-1): share of 40% of the season's matches */
  reliability: number;
  breakdown: AwardBreakdown;
  score: number;
  rank: number;
}
export interface BallonDorSeason {
  year: number;
  matches: number;
  entries: BallonDorEntry[];
}

/**
 * Ballon d'Or (season MVP) per year, members only.
 * score = (season rating − 6) × 20 × reliability + attack equivalent × 1.2 × position
 *       + (margin above the team × 1.5 + clean quarters × 2) × position + quarters played × 0.15
 *       + Data MOM × 3 + Player of the Month × 5 + appearances × 0.5
 * reliability = min(1, apps / (40% of the season's matches)) — a 3-match cameo can't win on rating.
 * attack equivalent = per match goals with 20% decay + 0.85 × assists, football ×2 (see potm.ts).
 */
/** Ballon d'Or weights: attack × 1.2, margin above team × 1.5, clean quarters × 2 (all position-adjusted). */
export const BALLON_K = { attack: 1.2, margin: 1.5, clean: 2, quarter: 0.15 };

export function computeBallonDor(
  players: Player[] = [],
  matches: Match[] = [],
  teams: Team[] = [],
  results: Result[] = [],
  rosters: Roster[] = [],
  goalEvents: GoalEvent[] = [],
  quarters: MatchQuarter[] = [],
  /** pass when already computed (the honours tab computes the monthly tables anyway) */
  potmWinners?: POTMWinner[],
  /** MOM votes / admin picks — they override Data MOM for that match */
  momVotes: MomVote[] = [],
): BallonDorSeason[] {
  const today = localISODate();
  const played = (matches ?? []).filter(m => m?.date && m.date <= today);
  const elig = awardEligible(players);
  const potmAll = potmWinners ?? computePOTMWinners(players, matches, teams, results, rosters, goalEvents, quarters, momVotes);

  const years = [...new Set(played.map(m => Number(m.date.slice(0, 4))))].sort((a, b) => b - a);
  return years.map(year => {
    const ym = played.filter(m => Number(m.date.slice(0, 4)) === year);
    const ids = new Set(ym.map(m => m.id));
    const yRosters = rosters.filter(r => ids.has(r.match_id));
    const yEvents = goalEvents.filter(g => ids.has(g.match_id));
    const yQuarters = quarters.filter(q => ids.has(q.match_id));
    const ratingRows = new Map(computeSeasonRatings(players, ym, yRosters, yEvents, yQuarters).map(r => [r.playerId, r]));
    const moms = dataMomCounts(players, ym, teams, results, yEvents, yQuarters, momVotes.filter(v => ids.has(v.match_id)));
    const profiles = awardProfiles(ym, yQuarters);
    const potmBy = new Map<number, number>();
    potmAll.forEach(w => { if (w.year === year) potmBy.set(w.player.id, (potmBy.get(w.player.id) ?? 0) + 1); });

    const entries = elig.map(p => {
      const apps = new Set(yRosters.filter(r => r.player_id === p.id).map(r => r.match_id)).size;
      const { goals, assists, eq } = attackEquivalent(p.id, ym, yRosters, yEvents);
      const rr = ratingRows.get(p.id);
      const rating = rr?.rating ?? 0;
      const reliability = Math.min(1, apps / Math.max(1, ym.length * 0.4));
      const mom = moms.get(p.id) ?? 0;
      const potm = potmBy.get(p.id) ?? 0;
      const prof = profiles.get(p.id);
      const pos = positionTerms(prof, eq, BALLON_K);
      const r1 = (v: number) => Math.round(v * 10) / 10;
      const breakdown: AwardBreakdown = {
        rating: r1(rating ? (rating - 6) * 20 * reliability : 0),
        attack: r1(pos.attack),
        margin: r1(pos.margin),
        clean: r1(pos.clean),
        quarters: r1((prof?.quarters ?? 0) * BALLON_K.quarter),
        mom: mom * 3,
        potm: potm * 5,
        apps: r1(apps * 0.5),
      };
      const score = breakdown.rating + breakdown.attack + breakdown.margin + breakdown.clean + breakdown.quarters + breakdown.mom + (breakdown.potm ?? 0) + (breakdown.apps ?? 0);
      return {
        playerId: p.id, goals, assists, apps, potm, mom, rating, cleanSheets: rr?.cleanSheets ?? 0, margin: prof?.margin ?? 0, group: pos.group,
        quarters: prof?.quarters ?? 0, cleanQuarters: prof?.cleanQuarters ?? 0, reliability: Math.round(reliability * 100) / 100, breakdown,
        score: Math.round(score * 10) / 10, rank: 0,
      };
    }).filter(e => e.apps >= 1 && e.score > 0)
      .sort((x, y) => y.score - x.score || y.rating - x.rating || y.goals - x.goals);

    entries.forEach((e, i) => { e.rank = i > 0 && entries[i - 1].score === e.score ? entries[i - 1].rank : i + 1; });
    return { year, matches: ym.length, entries };
  }).filter(s => s.entries.length > 0);
}
