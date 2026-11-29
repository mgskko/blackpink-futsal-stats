import { describe, expect, it } from "vitest";
import { countsForUs, isOpponentOwnGoal, isOurOwnGoal } from "./useFutsalData";

const ours = new Set([1]);
describe("own goal kinds", () => {
  it("opponent own goal (no scorer) counts for the team in team_id", () => {
    const g = { is_own_goal: true, goal_player_id: null, team_id: 1 };
    expect(isOpponentOwnGoal(g)).toBe(true);
    expect(countsForUs(g, ours)).toBe(true);
  });
  it("our own goal (our scorer) counts against us", () => {
    const g = { is_own_goal: true, goal_player_id: 7, team_id: 1 };
    expect(isOurOwnGoal(g)).toBe(true);
    expect(countsForUs(g, ours)).toBe(false);
  });
  it("a normal goal counts for its team", () => {
    expect(countsForUs({ is_own_goal: false, goal_player_id: 7, team_id: 1 }, ours)).toBe(true);
    expect(countsForUs({ is_own_goal: false, goal_player_id: 7, team_id: 2 }, ours)).toBe(false);
  });
});
