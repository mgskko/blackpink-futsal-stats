import { describe, expect, it } from "vitest";
import { awardProfiles, positionTerms } from "./awardScore";
import { BALLON_K } from "./awards";
import type { Match, MatchQuarter } from "@/hooks/useFutsalData";

const m = { id: 1, date: "2026-10-01", venue_id: 1, match_type: "11:11 축구", is_custom: false, has_detail_log: true, youtube_link: null, match_format: "s11" } as Match;
const q = (n: number, sf: number, sa: number): MatchQuarter =>
  ({ id: n, match_id: 1, quarter: n, score_for: sf, score_against: sa, lineup: { GK: [1], DF: [2], FW: [3], _slot: { 1: "GK", 2: "CB", 3: "ST" } } }) as MatchQuarter;

describe("award position terms", () => {
  const profiles = awardProfiles([m], [q(1, 1, 0), q(2, 1, 0), q(3, 0, 0), q(4, 2, 1)]);
  it("profiles the main group, margin and clean quarters", () => {
    expect(profiles.get(2)).toMatchObject({ group: "DF", quarters: 4, margin: 3, cleanQuarters: 3, relMargin: 0 });
  });
  it("gives defenders the clean-sheet credit and strikers the goal credit", () => {
    const df = positionTerms(profiles.get(2), 0, BALLON_K);
    const st = positionTerms(profiles.get(3), 2, BALLON_K); // 2 goal-equivalents
    expect(df.clean).toBeGreaterThan(st.clean * 5);
    expect(df.margin + df.clean + df.attack).toBeGreaterThan(st.attack);
  });
  it("credits the margin above the team, not the raw margin", () => {
    // player 4 plays only the two best quarters (+1 each) of a match averaging 0
    const qs = [
      { id: 11, match_id: 1, quarter: 1, score_for: 1, score_against: 0, lineup: { GK: [1], DF: [4] } },
      { id: 12, match_id: 1, quarter: 2, score_for: 1, score_against: 0, lineup: { GK: [1], DF: [4] } },
      { id: 13, match_id: 1, quarter: 3, score_for: 0, score_against: 1, lineup: { GK: [1], DF: [5] } },
      { id: 14, match_id: 1, quarter: 4, score_for: 0, score_against: 1, lineup: { GK: [1], DF: [5] } },
    ] as MatchQuarter[];
    const p = awardProfiles([m], qs);
    expect(p.get(4)!.relMargin).toBe(4); // (+1 − 0) × 2 quarters × football 2
    expect(p.get(5)!.relMargin).toBe(-4);
    expect(p.get(1)!.relMargin).toBe(0);
  });
});
