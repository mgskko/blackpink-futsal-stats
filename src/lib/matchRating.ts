// ─────────────────────────────────────────────────────────────
// Bunnies FC — Unified Match Rating Engine (single source of truth)
// FotMob-style 3.0 ~ 10.0 rating (v3), differentiated by sport & position.
//
// Every rating surface in the app (match lineup pitch, match stats table,
// player profile, season leaderboard) MUST read from this module so the same
// player always shows the exact same number.
// ─────────────────────────────────────────────────────────────
import type { Match, MatchQuarter, GoalEvent, Roster } from "@/hooks/useFutsalData";
import { sportOfMatch, type SportKey } from "@/lib/sport";
import { effectiveSlotMap } from "@/lib/positions";

/**
 * Detailed position group used for weighting.
 * Football: GK · DF (centre-backs) · FB (full/wing-backs) · DM · MF (central) · AM · W (wingers) · FW (strikers)
 * Futsal:   GK (goleiro) · DF (fixo) · MF (central ala) · W (left/right ala) · FW (pivo)
 */
export type RatingGroup = "GK" | "DF" | "FB" | "DM" | "MF" | "AM" | "W" | "FW";

export interface MatchRatingDetail {
  playerId: number;
  rating: number;
  base: number;
  attack: number;
  defense: number;
  discipline: number;
  teamMod: number;
  bonus: number;
  /** on-pitch goal-difference component */
  impact: number;
  /** share of the match's quarters played (1 when no lineup log) */
  share: number;
  goals: number;
  assists: number;
  ownGoals: number;
  quartersPlayed: number;
  conceded: number;
  cleanSheet: boolean;
  group: RatingGroup;
  slot: string | null;
  sport: SportKey;
  isOverride: boolean;
}

export interface RatingOverride {
  match_id: number;
  player_id: number;
  rating: number;
}

export interface CardCount {
  yellow: number;
  red: number;
}

export const RATING_BOUNDS = { base: 6.25, min: 3.0, max: 10.0 };

// ── Rating v3 tuning ──────────────────────────────────────────
// Every component is a *rate* or a *relative* measure, so playing more
// quarters is never penalised and a short cameo can't produce extremes.
interface SportTuning {
  goal: Record<RatingGroup, number>;
  assist: Record<RatingGroup, number>;
  /** no goal & no assist after playing ≥ half the match */
  blank: Record<RatingGroup, number>;
  /** on-pitch goal difference (margin) per quarter → rating */
  impactPerGoal: number;
  /** how much the margin counts per position: keepers and defenders live off it, strikers off goals */
  impactWeight: Record<RatingGroup, number>;
  impactClamp: number;
  /** baseline goals conceded per quarter for this sport */
  concededBaseline: number;
  /** weight of (expected − actual conceded per quarter) by position */
  defense: Record<RatingGroup, number>;
  defenseClamp: number;
  /** per clean-sheet quarter on the pitch */
  cleanQuarter: Record<RatingGroup, number>;
  cleanQuarterCap: number;
  /** whole-match clean sheet (played ≥ half) */
  cleanSheet: Record<RatingGroup, number>;
}

const SOCCER: SportTuning = {
  goal: { FW: 0.8, W: 0.9, AM: 0.95, MF: 1.0, DM: 1.15, FB: 1.2, DF: 1.25, GK: 1.7 },
  assist: { FW: 0.6, W: 0.65, AM: 0.7, MF: 0.8, DM: 0.85, FB: 0.8, DF: 0.9, GK: 1.1 },
  blank: { FW: -0.35, W: -0.2, AM: -0.15, MF: -0.05, DM: 0, FB: 0, DF: 0, GK: 0 },
  impactPerGoal: 0.6,
  impactWeight: { GK: 1.5, DF: 1.35, FB: 1.2, DM: 1.15, MF: 1.0, AM: 0.85, W: 0.8, FW: 0.75 },
  impactClamp: 1.3,
  concededBaseline: 0.6,
  defense: { GK: 1.0, DF: 0.75, FB: 0.55, DM: 0.4, MF: 0.22, AM: 0.1, W: 0.08, FW: 0.04 },
  defenseClamp: 0.85,
  cleanQuarter: { GK: 0.22, DF: 0.16, FB: 0.12, DM: 0.08, MF: 0.05, AM: 0.02, W: 0.02, FW: 0 },
  cleanQuarterCap: 0.8,
  cleanSheet: { GK: 0.7, DF: 0.5, FB: 0.4, DM: 0.2, MF: 0.1, AM: 0, W: 0, FW: 0 },
};

// Futsal: goals are frequent and everyone attacks/defends, so the spread between lines is smaller.
const FUTSAL: SportTuning = {
  goal: { FW: 0.42, W: 0.46, AM: 0.46, MF: 0.5, DM: 0.55, FB: 0.6, DF: 0.65, GK: 0.85 },
  assist: { FW: 0.3, W: 0.33, AM: 0.35, MF: 0.4, DM: 0.42, FB: 0.44, DF: 0.46, GK: 0.58 },
  blank: { FW: -0.25, W: -0.15, AM: -0.1, MF: -0.05, DM: 0, FB: 0, DF: 0, GK: 0 },
  impactPerGoal: 0.3,
  impactWeight: { GK: 1.4, DF: 1.3, FB: 1.2, DM: 1.1, MF: 1.0, AM: 0.9, W: 0.9, FW: 0.8 },
  impactClamp: 1.2,
  concededBaseline: 1.1,
  defense: { GK: 0.55, DF: 0.4, FB: 0.3, DM: 0.25, MF: 0.14, AM: 0.08, W: 0.06, FW: 0.03 },
  defenseClamp: 0.75,
  cleanQuarter: { GK: 0.12, DF: 0.08, FB: 0.06, DM: 0.05, MF: 0.03, AM: 0.01, W: 0.01, FW: 0 },
  cleanQuarterCap: 0.6,
  cleanSheet: { GK: 0.4, DF: 0.3, FB: 0.2, DM: 0.15, MF: 0.08, AM: 0, W: 0, FW: 0 },
};

export const OWN_GOAL_PENALTY = -0.8;
/** MOM no longer affects the rating (rating stays purely performance-derived). */
export const MOM_BONUS = 0;
export const YELLOW_PENALTY = -0.3;
export const RED_PENALTY = -1.0;
export const RESULT_MOD = { win: 0.25, draw: 0, loss: -0.25 };
/**
 * Margin blend:
 * - absolute: on-pitch margin per quarter played
 * - relative: that rate minus the team's rate in the match (did we do better with this player on?)
 * - volume: on-pitch margin spread over the whole match, so +4 over 4 quarters beats +2 over 3
 */
export const MARGIN_BLEND = { absolute: 0.4, relative: 0.3, volume: 0.3 };
/**
 * Later goals in the same match are worth less (hat-trick ≠ +3 flat), but never below a floor:
 * futsal sessions can produce 7-10 goals for one player and every one of them must still count.
 */
export const GOAL_DECAY = { soccer: { rate: 0.8, floor: 0.45 }, futsal: { rate: 0.9, floor: 0.55 } } as const;
/**
 * Attack above the knee is compressed instead of cut off, so more goals/assists always rank
 * higher (a hard cap used to tie a 10-goal and a 7-goal game at the same rating).
 */
export const ATTACK_KNEE = { at: 2.4, slope: 0.35 };
const softAttack = (x: number) => (x <= ATTACK_KNEE.at ? x : ATTACK_KNEE.at + (x - ATTACK_KNEE.at) * ATTACK_KNEE.slope);

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round2 = (v: number) => Math.round(v * 100) / 100;
// ratings are shown with one decimal: keep 2 decimals internally so close calls still order correctly

// ── lineup helpers (support both flat and teamA/teamB shapes) ──
const isCustomLineup = (l: any) => !!l && typeof l === "object" && !Array.isArray(l) && (l.teamA || l.teamB);
const idsOf = (raw: any): number[] =>
  raw == null ? [] : (Array.isArray(raw) ? raw : [raw]).map(Number).filter(n => !Number.isNaN(n));

const ROLES = ["GK", "DF", "MF", "FW"] as const;

function unitsOf(lineup: any): any[] {
  if (!lineup || typeof lineup !== "object") return [];
  return isCustomLineup(lineup) ? [lineup.teamA, lineup.teamB].filter(Boolean) : [lineup];
}

function roleInUnit(unit: any, pid: number): (typeof ROLES)[number] | null {
  for (const r of ROLES) {
    if (idsOf(unit?.[r] ?? unit?.[r.toLowerCase()]).includes(pid)) return r;
  }
  return null;
}

function teamOfPlayer(lineup: any, pid: number): "teamA" | "teamB" | null {
  if (!isCustomLineup(lineup)) return null;
  if (roleInUnit(lineup.teamA, pid)) return "teamA";
  if (roleInUnit(lineup.teamB, pid)) return "teamB";
  return null;
}

/** Detailed slot code → rating group (football and futsal codes share one table). */
const SLOT_GROUP: Record<string, RatingGroup> = {
  GK: "GK",
  // football
  CB: "DF", LCB: "DF", RCB: "DF", "CB-L": "DF", "CB-R": "DF",
  LB: "FB", RB: "FB", LWB: "FB", RWB: "FB",
  DM: "DM", CDM: "DM", "L-DM": "DM", "R-DM": "DM",
  CM: "MF", LCM: "MF", RCM: "MF",
  AM: "AM", CAM: "AM",
  LW: "W", RW: "W", LM: "W", RM: "W",
  ST: "FW", CF: "FW", LS: "FW", RS: "FW",
  // futsal
  FIXO: "DF", "L-FIXO": "DF", "R-FIXO": "DF",
  ALA: "MF", "L-ALA": "W", "R-ALA": "W",
  PIVO: "FW", "L-PIVO": "FW", "R-PIVO": "FW",
};

export function groupOf(role: (typeof ROLES)[number], slot: string | null): RatingGroup {
  if (slot && SLOT_GROUP[slot]) return SLOT_GROUP[slot];
  // role only (no detailed position saved)
  return role === "GK" ? "GK" : role === "DF" ? "DF" : role === "MF" ? "MF" : "FW";
}

/** Short Korean / English label for a rating group (sport aware). */
export function groupLabel(g: RatingGroup, sport: SportKey, isEn: boolean): string {
  if (sport === "futsal") {
    const fut: Partial<Record<RatingGroup, [string, string]>> = { GK: ["골레이로", "Goleiro"], DF: ["픽소", "Fixo"], MF: ["중앙 아라", "Ala"], W: ["아라", "Ala"], FW: ["피보", "Pivo"] };
    const v = fut[g];
    if (v) return isEn ? v[1] : v[0];
  }
  const foot: Record<RatingGroup, [string, string]> = {
    GK: ["골키퍼", "GK"], DF: ["센터백", "CB"], FB: ["풀백", "FB"], DM: ["수비형 MF", "DM"], MF: ["중앙 MF", "CM"], AM: ["공격형 MF", "AM"], W: ["윙어", "W"], FW: ["공격수", "FW"],
  };
  return isEn ? foot[g][1] : foot[g][0];
}

/** Defensive groups (for defensive stats / badges). */
export const isDefensiveGroup = (g: RatingGroup) => g === "GK" || g === "DF" || g === "FB";

export interface ComputeMatchRatingsInput {
  match: Match | null | undefined;
  quarters: MatchQuarter[];
  goalEvents: GoalEvent[];
  rosters?: Roster[];
  /** @deprecated MOM no longer affects the rating — kept for call-site compatibility */
  momPlayerIds?: number[];
  /** admin manual override: playerId -> rating */
  overrides?: Map<number, number>;
  cards?: Map<number, CardCount>;
  /** our result when there is no quarter log (from the results table) */
  result?: "win" | "draw" | "loss" | null;
  /** guests (용병) are never rated */
  guestIds?: Set<number>;
}

/**
 * Compute the per-match rating for every player involved in the match.
 * Works with or without per-quarter lineup logs (falls back to roster totals).
 */
export function computeMatchRatings({
  match,
  quarters,
  goalEvents,
  rosters = [],
  overrides,
  cards,
  result: resultLabel = null,
  guestIds,
}: ComputeMatchRatingsInput): Map<number, MatchRatingDetail> {
  const out = new Map<number, MatchRatingDetail>();
  if (!match) return out;

  const matchId = match.id;
  const sport = sportOfMatch(match);
  const W = sport === "soccer" ? SOCCER : FUTSAL;

  const qs = quarters.filter(q => q.match_id === matchId).sort((a, b) => a.quarter - b.quarter);
  const events = goalEvents.filter(g => g.match_id === matchId);
  const matchRosters = rosters.filter(r => r.match_id === matchId);

  interface Acc {
    quartersPlayed: number;
    roleCount: Record<RatingGroup, number>;
    slot: string | null;
    goals: number;
    assists: number;
    ownGoals: number;
    conceded: number;
    goalsFor: number;
    margin: number;
    defQuarters: number;
    cleanQuarters: number;
    team: "teamA" | "teamB" | null;
  }
  const state = new Map<number, Acc>();
  const init = (pid: number): Acc => {
    if (!state.has(pid)) {
      state.set(pid, {
        quartersPlayed: 0,
        roleCount: { GK: 0, DF: 0, FB: 0, DM: 0, MF: 0, AM: 0, W: 0, FW: 0 },
        slot: null,
        goals: 0,
        assists: 0,
        ownGoals: 0,
        conceded: 0,
        goalsFor: 0,
        margin: 0,
        defQuarters: 0,
        cleanQuarters: 0,
        team: null,
      });
    }
    return state.get(pid)!;
  };

  // 1) per-quarter presence, position and conceded/scored context
  qs.forEach(q => {
    const lineup: any = q.lineup;
    if (!lineup || typeof lineup !== "object") return;
    const forBase = q.score_for || 0;
    const againstBase = q.score_against || 0;
    unitsOf(lineup).forEach(unit => {
      const slotMap = effectiveSlotMap(unit, (match as any).match_format);
      ROLES.forEach(role => {
        idsOf(unit?.[role] ?? unit?.[role.toLowerCase()]).forEach(pid => {
          const s = init(pid);
          const slot = slotMap[String(pid)] ?? null;
          if (slot) s.slot = slot;
          const isB = isCustomLineup(lineup) && teamOfPlayer(lineup, pid) === "teamB";
          const gf = isB ? againstBase : forBase;
          const ga = isB ? forBase : againstBase;
          s.quartersPlayed += 1;
          s.goalsFor += gf;
          s.conceded += ga;
          s.margin += gf - ga;
          if (ga === 0) s.cleanQuarters += 1;
          if (isB) s.team = "teamB";
          else if (isCustomLineup(lineup)) s.team = "teamA";
          s.roleCount[groupOf(role, slot)] += 1;
          if (role === "GK" || role === "DF") s.defQuarters += 1;
        });
      });
    });
  });

  // 2) goals / assists / own goals
  events.forEach(g => {
    if (g.goal_player_id) {
      const s = init(g.goal_player_id);
      if (g.is_own_goal) s.ownGoals += 1;
      else s.goals += 1;
    }
    if (g.assist_player_id) init(g.assist_player_id).assists += 1;
  });

  // 3) roster fallback (older matches without event/lineup logs)
  matchRosters.forEach(r => {
    const s = init(r.player_id);
    if (events.length === 0) {
      s.goals += r.goals || 0;
      s.assists += r.assists || 0;
    }
  });

  // 4) match context
  const lineupQuarters = qs.filter(q => q.lineup && typeof q.lineup === "object" && unitsOf(q.lineup).some(u => ROLES.some(r => idsOf(u?.[r]).length)));
  const T = lineupQuarters.length;
  const totalFor = qs.reduce((a, q) => a + (q.score_for || 0), 0);
  const totalAgainst = qs.reduce((a, q) => a + (q.score_against || 0), 0);
  const teamGAperQ = T > 0 ? totalAgainst / T : W.concededBaseline;
  // expected conceded per quarter: half this match's average, half the sport baseline
  const expectedGA = 0.5 * teamGAperQ + 0.5 * W.concededBaseline;

  // team margin per logged quarter, per side (intrasquad: team B sees the mirror)
  const teamPerQ = (side: "teamA" | "teamB" | null) => {
    if (T === 0) return 0;
    const d = (totalFor - totalAgainst) / T;
    return side === "teamB" ? -d : d;
  };

  state.forEach((s, pid) => {
    if (guestIds?.has(pid)) return;
    const played = s.quartersPlayed;
    const hasLineup = T > 0;
    // In a lineup-logged match, roster-only players never stepped on the pitch: no rating
    // (unless the log says they scored/assisted, i.e. the lineup is incomplete).
    if (hasLineup && played === 0 && s.goals + s.assists + s.ownGoals === 0) return;

    const group = (Object.entries(s.roleCount) as [RatingGroup, number][]).sort((a, b) => b[1] - a[1])[0];
    const g: RatingGroup = group && group[1] > 0 ? group[0] : "MF";
    const share = hasLineup ? Math.min(1, played / T) : 1;
    // short cameos keep their goals but context terms are shrunk toward neutral
    const weight = hasLineup ? 0.5 + 0.5 * Math.min(1, share / 0.6) : 0.7;

    // attack (diminishing returns per extra goal)
    const decay = GOAL_DECAY[sport];
    let attack = 0;
    for (let k = 0; k < s.goals; k++) attack += W.goal[g] * Math.max(decay.floor, Math.pow(decay.rate, k));
    attack += s.assists * W.assist[g];
    attack = softAttack(attack);
    const blank = s.goals === 0 && s.assists === 0 && share >= 0.5 ? W.blank[g] : 0;
    attack += blank + s.ownGoals * OWN_GOAL_PENALTY;

    // on-pitch impact: margin per quarter (absolute + relative to the team), weighted by position
    const pmPerQ = played > 0 ? s.margin / played : hasLineup ? 0 : (totalFor - totalAgainst) / Math.max(1, qs.length || 4);
    const relPerQ = played > 0 ? pmPerQ - teamPerQ(s.team) : 0;
    const volume = hasLineup && T > 0 ? s.margin / T : pmPerQ;
    const marginTerm = MARGIN_BLEND.absolute * pmPerQ + MARGIN_BLEND.relative * relPerQ + MARGIN_BLEND.volume * volume;
    const impact = clamp(marginTerm * W.impactPerGoal * W.impactWeight[g], -W.impactClamp, W.impactClamp) * weight;

    // defense: conceded rate vs expectation, clean quarters, clean sheet
    let defense = 0;
    let cleanSheet = false;
    if (played > 0) {
      const gaPerQ = s.conceded / played;
      defense += clamp((expectedGA - gaPerQ) * W.defense[g], -W.defenseClamp, W.defenseClamp);
      const cleanQs = s.cleanQuarters;
      defense += Math.min(W.cleanQuarterCap, cleanQs * W.cleanQuarter[g]);
      cleanSheet = s.conceded === 0 && share >= 0.5;
      if (cleanSheet) defense += W.cleanSheet[g];
      defense *= weight;
    } else if (!hasLineup && qs.length > 0 && totalAgainst === 0) {
      cleanSheet = true;
      defense += 0.2;
    }

    // discipline
    const c = cards?.get(pid);
    const discipline = (c?.yellow ?? 0) * YELLOW_PENALTY + (c?.red ?? 0) * RED_PENALTY;

    // team result (the club's result, not the player's on-pitch margin — that's in impact)
    let teamResult: keyof typeof RESULT_MOD = "draw";
    if (qs.length > 0) {
      const isB = isCustomLineup(lineupQuarters[0]?.lineup) && s.team === "teamB";
      const f = isB ? totalAgainst : totalFor;
      const a = isB ? totalFor : totalAgainst;
      teamResult = f > a ? "win" : f < a ? "loss" : "draw";
    } else if (resultLabel) {
      teamResult = resultLabel;
    }
    const teamMod = RESULT_MOD[teamResult] * weight;

    const rawUnsafe = RATING_BOUNDS.base + attack + impact + defense + discipline + teamMod;
    const raw = Number.isFinite(rawUnsafe) ? rawUnsafe : RATING_BOUNDS.base;

    const overrideVal = overrides?.get(pid);
    const isOverride = typeof overrideVal === "number" && Number.isFinite(overrideVal);

    out.set(pid, {
      playerId: pid,
      rating: round2(isOverride ? clamp(overrideVal as number, 0, RATING_BOUNDS.max) : clamp(raw, RATING_BOUNDS.min, RATING_BOUNDS.max)),
      base: RATING_BOUNDS.base,
      attack: round2(attack),
      defense: round2(defense),
      discipline: round2(discipline),
      teamMod: round2(teamMod),
      bonus: 0,
      impact: round2(impact),
      share: round2(share),
      goals: s.goals,
      assists: s.assists,
      ownGoals: s.ownGoals,
      quartersPlayed: played,
      conceded: s.conceded,
      cleanSheet,
      group: g,
      slot: s.slot,
      sport,
      isOverride,
    });
  });

  return out;
}

/** Colour tone shared by every rating badge in the app (FotMob bands). */
/** Rating chip colours. 8+ wears the club kit (ink + bunny pink); below that one green → amber → red scale. */
export const ratingTone = (v: number) =>
  !v ? "bg-muted text-muted-foreground"
    : v >= 8 ? "bg-kit text-kit-ink"
      : v >= 7 ? "bg-win text-white"
        : v >= 6.5 ? "bg-win/15 text-win"
          : v >= 6 ? "bg-warn/15 text-warn"
            : "bg-loss/12 text-loss";

export const ratingTextTone = (r: number) =>
  r >= 8 ? "text-primary" : r >= 7 ? "text-win" : r >= 6.5 ? "text-win/80" : r >= 6 ? "text-warn" : "text-loss";
