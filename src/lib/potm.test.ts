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

describe("official MOM", () => {
  const mm = { id: 9, date: "2026-10-01", venue_id: 1, match_type: "6:6 풋살", is_custom: false, has_detail_log: true, youtube_link: null, match_format: "futsal6" } as Match;
  const pls = [1, 2, 3].map(i => ({ id: i, name: `P${i}`, is_active: true, join_date: "2024-01-01", back_number: i, profile_image_url: null })) as any[];
  const ev = [g(9, 1), g(9, 1), g(9, 2)];
  it("uses Data MOM without votes, the vote winner (admin pick) with votes", async () => {
    const { officialMom, dataMomCounts } = await import("./potm");
    expect(officialMom(mm, pls, [], [], ev, []).playerIds).toEqual([1]);
    const votes = [{ match_id: 9, voted_player_id: 2 }];
    expect(officialMom(mm, pls, [], [], ev, [], votes)).toEqual({ playerIds: [2], source: "vote" });
    expect(dataMomCounts(pls, [mm], [], [], ev, [], votes).get(2)).toBe(1);
    expect(dataMomCounts(pls, [mm], [], [], ev, [], votes).get(1)).toBeUndefined();
  });
  it("breaks a vote tie by the Data MOM order", async () => {
    const { officialMom } = await import("./potm");
    const votes = [{ match_id: 9, voted_player_id: 2 }, { match_id: 9, voted_player_id: 1 }];
    expect(officialMom(mm, pls, [], [], ev, [], votes).playerIds).toEqual([1]);
  });
});
