import type { GoalEvent } from "@/hooks/useFutsalData";

/** Goal combination between two players: who assisted whom, both directions. */
export interface Combo {
  a: number;
  b: number;
  /** goals a assisted for b */
  aToB: number;
  /** goals b assisted for a */
  bToA: number;
  total: number;
}

const clean = (events: GoalEvent[], eligible?: Set<number>) =>
  (events ?? []).filter(
    g => !g.is_own_goal && g.goal_player_id && g.assist_player_id && g.goal_player_id !== g.assist_player_id &&
      (!eligible || (eligible.has(g.goal_player_id) && eligible.has(g.assist_player_id))),
  );

/** Club-wide top pairs by goals created together (unordered pairs). */
export function topCombos(events: GoalEvent[], eligible?: Set<number>, limit = 10): Combo[] {
  const acc = new Map<string, Combo>();
  clean(events, eligible).forEach(g => {
    const s = g.assist_player_id!, t = g.goal_player_id!;
    const [a, b] = s < t ? [s, t] : [t, s];
    const k = `${a}:${b}`;
    const c = acc.get(k) ?? { a, b, aToB: 0, bToA: 0, total: 0 };
    if (s === a) c.aToB++; else c.bToA++;
    c.total++;
    acc.set(k, c);
  });
  return [...acc.values()].sort((x, y) => y.total - x.total || Math.min(y.aToB, y.bToA) - Math.min(x.aToB, x.bToA)).slice(0, limit);
}

export interface PartnerCombo {
  partnerId: number;
  /** my assists for the partner's goals */
  given: number;
  /** partner's assists for my goals */
  received: number;
  total: number;
}

/** One player's top goal partners: assists given and received with each teammate. */
export function partnerCombos(events: GoalEvent[], playerId: number, eligible?: Set<number>, limit = 10): PartnerCombo[] {
  const acc = new Map<number, PartnerCombo>();
  clean(events, eligible).forEach(g => {
    const s = g.assist_player_id!, t = g.goal_player_id!;
    if (s !== playerId && t !== playerId) return;
    const partner = s === playerId ? t : s;
    const c = acc.get(partner) ?? { partnerId: partner, given: 0, received: 0, total: 0 };
    if (s === playerId) c.given++; else c.received++;
    c.total++;
    acc.set(partner, c);
  });
  return [...acc.values()].sort((x, y) => y.total - x.total || y.given - x.given).slice(0, limit);
}
