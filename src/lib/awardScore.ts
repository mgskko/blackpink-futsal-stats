import type { Match, MatchQuarter } from "@/hooks/useFutsalData";
import { groupOf, type RatingGroup } from "@/lib/matchRating";
import { effectiveSlotMap } from "@/lib/positions";
import { sportOfMatch } from "@/lib/sport";

/** Football goals/margins are ~2x scarcer than futsal's, so they weigh double. */
const SPORT_FACTOR = { futsal: 1, soccer: 2 } as const;

/**
 * Position weights for award scores. Goals favour attackers by nature, so attacking output
 * is discounted up front and the on-pitch margin and clean quarters reward the back line.
 */
export const AWARD_POS: Record<"attack" | "margin" | "clean", Record<RatingGroup, number>> = {
  attack: { FW: 0.8, W: 0.85, AM: 0.9, MF: 1.0, DM: 1.1, FB: 1.15, DF: 1.2, GK: 1.3 },
  margin: { GK: 1.5, DF: 1.35, FB: 1.2, DM: 1.1, MF: 1.0, AM: 0.85, W: 0.8, FW: 0.75 },
  clean: { GK: 1.6, DF: 1.3, FB: 1.1, DM: 0.8, MF: 0.5, AM: 0.2, W: 0.2, FW: 0.1 },
};

export interface AwardProfile {
  /** most-played position group */
  group: RatingGroup;
  quarters: number;
  /** raw on-pitch margin (sum) */
  margin: number;
  /**
   * on-pitch margin above the team's average in the same matches, summed over quarters played
   * (sport-weighted: a football goal counts double). A losing season doesn't sink everyone.
   */
  relMargin: number;
  cleanQuarters: number;
  cleanRate: number;
}

const ROLES = ["GK", "DF", "MF", "FW"] as const;
const ids = (raw: any): number[] => (raw == null ? [] : (Array.isArray(raw) ? raw : [raw]).map(Number).filter(n => !Number.isNaN(n)));

/** Per-player on-pitch profile over a set of matches (lineup-logged quarters only). */
export function awardProfiles(matches: Match[], quarters: MatchQuarter[]): Map<number, AwardProfile> {
  const byId = new Map(matches.map(m => [m.id, m]));
  const acc = new Map<number, { roles: Record<RatingGroup, number>; q: number; m: number; rel: number; clean: number }>();
  // team margin per logged quarter, per match (team A view)
  const teamAvg = new Map<number, number>();
  const tally = new Map<number, { d: number; n: number }>();
  quarters.forEach(q => {
    if (!q.lineup || typeof q.lineup !== "object") return;
    const t = tally.get(q.match_id) ?? { d: 0, n: 0 };
    t.d += (q.score_for || 0) - (q.score_against || 0);
    t.n++;
    tally.set(q.match_id, t);
  });
  tally.forEach((t, mid) => teamAvg.set(mid, t.n ? t.d / t.n : 0));
  quarters.forEach(q => {
    const m = byId.get(q.match_id);
    const l: any = q.lineup;
    if (!m || !l || typeof l !== "object") return;
    const f = SPORT_FACTOR[sportOfMatch(m)];
    const avgA = teamAvg.get(q.match_id) ?? 0;
    const units: [any, number, number, number][] = l.teamA || l.teamB
      ? [[l.teamA, q.score_for || 0, q.score_against || 0, avgA], [l.teamB, q.score_against || 0, q.score_for || 0, -avgA]]
      : [[l, q.score_for || 0, q.score_against || 0, avgA]];
    units.forEach(([u, gf, ga, avg]) => {
      if (!u) return;
      const slots = effectiveSlotMap(u, (m as any).match_format);
      ROLES.forEach(role => ids(u[role]).forEach(pid => {
        const a = acc.get(pid) ?? { roles: { GK: 0, DF: 0, FB: 0, DM: 0, MF: 0, AM: 0, W: 0, FW: 0 }, q: 0, m: 0, rel: 0, clean: 0 };
        a.roles[groupOf(role, slots[String(pid)] ?? null)]++;
        a.q++;
        a.m += gf - ga;
        a.rel += (gf - ga - avg) * f;
        if (ga === 0) a.clean++;
        acc.set(pid, a);
      }));
    });
  });
  const out = new Map<number, AwardProfile>();
  acc.forEach((a, pid) => {
    const group = (Object.entries(a.roles) as [RatingGroup, number][]).sort((x, y) => y[1] - x[1])[0][0];
    out.set(pid, { group, quarters: a.q, margin: a.m, relMargin: Math.round(a.rel * 100) / 100, cleanQuarters: a.clean, cleanRate: a.q ? a.clean / a.q : 0 });
  });
  return out;
}

/** Position-aware parts of an award score (attack is discounted for attackers, margin/clean reward defenders). */
export function positionTerms(profile: AwardProfile | undefined, attackEq: number, k: { attack: number; margin: number; clean: number }) {
  const g: RatingGroup = profile?.group ?? "MF";
  const attack = attackEq * k.attack * AWARD_POS.attack[g];
  // volume terms, like goals: season (or month) totals, not rates
  const margin = profile ? profile.relMargin * k.margin * AWARD_POS.margin[g] : 0;
  const clean = profile ? profile.cleanQuarters * k.clean * AWARD_POS.clean[g] : 0;
  return { attack, margin, clean, group: g };
}
