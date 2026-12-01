import { describe, expect, it } from "vitest";
import { computeDataMOM } from "./useMatchAnalysis";
import type { GoalEvent, Match, Player } from "./useFutsalData";

const m = { id: 70, date: "2026-11-29", venue_id: 1, match_type: "6:6 풋살", is_custom: false, has_detail_log: true, youtube_link: null, match_format: "futsal6" } as Match;
const pl = (id: number, name: string) => ({ id, name, is_active: true, join_date: "2024-01-01", back_number: id, profile_image_url: null }) as Player;
let gid = 1;
const goal = (s: number, a: number | null = null) => ({ id: gid++, match_id: 70, team_id: 1, quarter: 1, goal_player_id: s, assist_player_id: a, is_own_goal: false, video_timestamp: null, assist_type: null, goal_type: null, build_up_process: null }) as GoalEvent;

describe("Data MOM without a lineup log", () => {
  it("picks the top rating, i.e. the most goals/assists", () => {
    const ev = [...Array(10)].map(() => goal(2)).concat([...Array(7)].map(() => goal(1)), [goal(3, 2), goal(3, 2), goal(3, 2)]);
    const mom = computeDataMOM(70, [pl(1, "윤태규"), pl(2, "고명석"), pl(3, "이민혁")], [], ev, [], [], m);
    expect(mom?.playerId).toBe(2);
  });
});
