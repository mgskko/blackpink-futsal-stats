import { describe, expect, it } from "vitest";
import { partnerCombos, topCombos } from "./combos";
import type { GoalEvent } from "@/hooks/useFutsalData";

let id = 1;
const g = (scorer: number, assist: number | null, og = false) =>
  ({ id: id++, match_id: 1, team_id: 1, quarter: 1, goal_player_id: scorer, assist_player_id: assist, is_own_goal: og, video_timestamp: null, assist_type: null, goal_type: null, build_up_process: null }) as GoalEvent;

describe("combos", () => {
  const events = [g(1, 2), g(1, 2), g(2, 1), g(3, 1), g(3, null), g(1, 9), g(4, 2, true)];
  it("counts both directions per pair and skips own goals / guests", () => {
    const top = topCombos(events, new Set([1, 2, 3, 4]));
    expect(top[0]).toEqual({ a: 1, b: 2, aToB: 1, bToA: 2, total: 3 });
    expect(top[1]).toEqual({ a: 1, b: 3, aToB: 1, bToA: 0, total: 1 });
    expect(top).toHaveLength(2);
  });
  it("lists one player's partners with given/received", () => {
    const p = partnerCombos(events, 1, new Set([1, 2, 3]));
    expect(p[0]).toEqual({ partnerId: 2, given: 1, received: 2, total: 3 });
    expect(p[1]).toEqual({ partnerId: 3, given: 1, received: 0, total: 1 });
  });
});
