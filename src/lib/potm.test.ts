import { describe, expect, it } from "vitest";
import { attackEquivalent } from "./potm";
import type { GoalEvent, Match } from "@/hooks/useFutsalData";

const m = (id: number, fmt: string) => ({ id, date: "2026-10-01", venue_id: 1, match_type: fmt.startsWith("s") ? "11:11 축구" : "6:6 풋살", is_custom: false, has_detail_log: true, youtube_link: null, match_format: fmt }) as Match;
let id = 1;
const g = (mid: number, s: number, a: number | null = null) =>
  ({ id: id++, match_id: mid, team_id: 1, quarter: 1, goal_player_id: s, assist_player_id: a, is_own_goal: false, video_timestamp: null, assist_type: null, goal_type: null, build_up_process: null }) as GoalEvent;

describe("attack equivalent (rating v4.1 shape)", () => {
  it("decays extra goals within a match and values an assist at 0.85", () => {
    const matches = [m(1, "futsal6")];
    const ev = [g(1, 1, 2), g(1, 1, 2), g(1, 1)];
    expect(attackEquivalent(1, matches, [], ev).eq).toBeCloseTo(1 + 0.8 + 0.64, 5);
    expect(attackEquivalent(2, matches, [], ev).eq).toBeCloseTo(1.7, 5);
  });
  it("counts a football goal double", () => {
    expect(attackEquivalent(1, [m(2, "s11")], [], [g(2, 1)]).eq).toBeCloseTo(2, 5);
  });
});
