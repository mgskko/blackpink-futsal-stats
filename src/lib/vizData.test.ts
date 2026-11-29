import { describe, expect, it } from "vitest";
import { goalSources, monthly, rollingForm, scorelines, tagCounts, type MatchPoint } from "./vizData";
import type { GoalEvent } from "@/hooks/useFutsalData";

const pt = (d: string, gf: number, ga: number): MatchPoint => ({ id: Number(d.replace(/-/g, "")), date: d, label: d, opp: "x", gf, ga, result: gf > ga ? "승" : gf < ga ? "패" : "무" });
const series = [pt("2026-01-01", 3, 1), pt("2026-01-08", 1, 1), pt("2026-02-01", 0, 2)];

describe("vizData", () => {
  it("rolling points per game", () => {
    expect(rollingForm(series, 2).map(x => x.ppg)).toEqual([3, 2, 0.5]);
  });
  it("monthly W/D/L", () => {
    const m = monthly(series);
    expect(m[0]).toMatchObject({ 승: 1, 무: 1, 패: 0, gf: 4, ga: 2 });
    expect(m[1]).toMatchObject({ 패: 1 });
  });
  it("scoreline grid caps high scores", () => {
    const g = scorelines([pt("2026-03-01", 9, 0)], 6);
    expect(g[6][0]).toBe(1);
  });
  it("goal sources separate opponent own goals", () => {
    const ev = (o: Partial<GoalEvent>) => ({ id: 1, match_id: 1, team_id: 1, quarter: 1, goal_player_id: 2, assist_player_id: null, is_own_goal: false, video_timestamp: null, assist_type: null, goal_type: null, build_up_process: null, ...o }) as GoalEvent;
    const s = goalSources([ev({ assist_player_id: 3 }), ev({}), ev({ is_own_goal: true, goal_player_id: null }), ev({ is_own_goal: true })], new Set([1]));
    expect(s).toEqual({ assisted: 1, solo: 1, oppOg: 1, total: 3 });
  });
  it("tag counts fold the tail into 기타", () => {
    const ev = (t: string) => ({ goal_type: t }) as GoalEvent;
    const r = tagCounts(["a", "a", "b", "c"].map(ev), "goal_type", 2);
    expect(r).toEqual([{ name: "a", value: 2 }, { name: "b", value: 1 }, { name: "기타", value: 1 }]);
  });
});
