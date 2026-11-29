import { describe, expect, it } from "vitest";
import { getPlayerTraits } from "./traits";
import type { GoalEvent, Match, MatchQuarter, Player, Result, Roster, Team } from "@/hooks/useFutsalData";

/** 10 futsal matches; player 1 scores `g(i)` goals in match i. */
function ctx(g: (i: number) => number, opts: { soccer?: boolean } = {}) {
  const players = [1, 2, 3, 4, 5].map(id => ({ id, name: `P${id}`, is_active: true, is_member: true, join_date: "2026-01-01", back_number: id, profile_image_url: null }) as Player);
  const matches: Match[] = [], teams: Team[] = [], results: Result[] = [], rosters: Roster[] = [], quarters: MatchQuarter[] = [], goalEvents: GoalEvent[] = [];
  let gid = 1;
  for (let i = 0; i < 10; i++) {
    const id = i + 1;
    matches.push({ id, date: `2026-03-${String(id).padStart(2, "0")}`, venue_id: 1, match_type: opts.soccer ? "11:11 축구" : "6:6 풋살", is_custom: false, has_detail_log: true, youtube_link: null, match_format: opts.soccer ? "s11" : "futsal5" } as Match);
    teams.push({ id: id * 10, match_id: id, name: "버니즈", is_ours: true, original_age_desc: null, age_category: null }, { id: id * 10 + 1, match_id: id, name: "opp", is_ours: false, original_age_desc: null, age_category: null });
    const goals = g(i);
    results.push({ id: id * 2, team_id: id * 10, match_id: id, result: "승", score_for: goals + 1, score_against: 1 }, { id: id * 2 + 1, team_id: id * 10 + 1, match_id: id, result: "패", score_for: 1, score_against: goals + 1 });
    [1, 2, 3, 4, 5].forEach(p => rosters.push({ id: id * 100 + p, match_id: id, team_id: id * 10, player_id: p, goals: 0, assists: 0 }));
    for (let q = 1; q <= 4; q++) quarters.push({ id: id * 10 + q, match_id: id, quarter: q, score_for: q === 1 ? goals + 1 : 0, score_against: q === 2 ? 1 : 0, lineup: { GK: [5], DF: [4], MF: [2, 3], FW: [1] } } as MatchQuarter);
    for (let k = 0; k < goals; k++) goalEvents.push({ id: gid++, match_id: id, team_id: id * 10, quarter: 1, goal_player_id: 1, assist_player_id: null, is_own_goal: false, video_timestamp: null, assist_type: null, goal_type: null, build_up_process: null } as GoalEvent);
  }
  return { players, matches, teams, results, rosters, goalEvents, quarters };
}

describe("traits", () => {
  it("gives a prolific futsal striker the finisher trait and the scoring title", () => {
    const keys = getPlayerTraits(1, ctx(() => 2)).map(t => t.key);
    expect(keys).toContain("finisher");
    expect(keys.some(k => k.startsWith("title-career") && k.endsWith("goals"))).toBe(true);
  });

  it("flags a boom-or-bust scorer as a wildcard", () => {
    const keys = getPlayerTraits(1, ctx(i => (i % 2 ? 5 : 0))).map(t => t.key);
    expect(keys).toContain("dice");
  });

  it("uses lower football thresholds", () => {
    expect(getPlayerTraits(1, ctx(() => 1, { soccer: true })).map(t => t.key)).toContain("finisher");
    expect(getPlayerTraits(1, ctx(() => 1)).map(t => t.key)).not.toContain("finisher");
  });
});
