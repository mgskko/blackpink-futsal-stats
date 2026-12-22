import { describe, expect, it } from "vitest";
import { buildRecap, headlineText, recapScenes, yearMatches, type RecapInput } from "./recap";
import type { GoalEvent, Match, MatchQuarter, Player, Result, Roster, Team } from "@/hooks/useFutsalData";

const player = (id: number, name: string, extra: Partial<Player> = {}): Player =>
  ({ id, name, is_active: true, is_member: true, join_date: "2026-01-01", back_number: id, profile_image_url: null, ...extra }) as Player;

const players = [player(1, "고명석"), player(2, "윤태규"), player(3, "이래현"), player(9, "용병2")];

const match = (id: number, date: string, extra: Partial<Match> = {}): Match =>
  ({ id, date, venue_id: 1, match_type: "6:6 풋살", match_format: "futsal6", is_custom: false, has_detail_log: true, youtube_link: null, ...extra }) as Match;

/** 3 played matches in 2026 + one 2025 match + one future fixture that must be ignored. */
const matches = [
  match(10, "2026-03-08"),
  match(11, "2026-07-12"),
  match(12, "2026-07-26"),
  match(5, "2025-11-02"),
  match(99, "2026-12-31"),
];

const teams: Team[] = [
  { id: 100, match_id: 10, name: "버니즈", is_ours: true, original_age_desc: null, age_category: null },
  { id: 101, match_id: 10, name: "종로FC", is_ours: false, original_age_desc: null, age_category: null },
  { id: 110, match_id: 11, name: "버니즈", is_ours: true, original_age_desc: null, age_category: null },
  { id: 111, match_id: 11, name: "MKFC", is_ours: false, original_age_desc: null, age_category: null },
  { id: 120, match_id: 12, name: "버니즈", is_ours: true, original_age_desc: null, age_category: null },
  { id: 121, match_id: 12, name: "보문FC", is_ours: false, original_age_desc: null, age_category: null },
  { id: 150, match_id: 5, name: "버니즈", is_ours: true, original_age_desc: null, age_category: null },
  { id: 151, match_id: 5, name: "옛상대", is_ours: false, original_age_desc: null, age_category: null },
];

const results: Result[] = [
  { id: 1, match_id: 10, team_id: 100, result: "승", score_for: 4, score_against: 1 },
  { id: 2, match_id: 10, team_id: 101, result: "패", score_for: 1, score_against: 4 },
  { id: 3, match_id: 11, team_id: 110, result: "패", score_for: 1, score_against: 3 },
  { id: 4, match_id: 11, team_id: 111, result: "승", score_for: 3, score_against: 1 },
  { id: 5, match_id: 12, team_id: 120, result: "무", score_for: 2, score_against: 2 },
  { id: 6, match_id: 12, team_id: 121, result: "무", score_for: 2, score_against: 2 },
  { id: 7, match_id: 5, team_id: 150, result: "승", score_for: 9, score_against: 0 },
];

// player 1 plays all three; player 2 only the first; player 3 the last two
const rosters: Roster[] = [
  { id: 1, match_id: 10, team_id: 100, player_id: 1, goals: 0, assists: 0 },
  { id: 2, match_id: 10, team_id: 100, player_id: 2, goals: 0, assists: 0 },
  { id: 3, match_id: 11, team_id: 110, player_id: 1, goals: 0, assists: 0 },
  { id: 4, match_id: 11, team_id: 110, player_id: 3, goals: 0, assists: 0 },
  { id: 5, match_id: 12, team_id: 120, player_id: 1, goals: 0, assists: 0 },
  { id: 6, match_id: 12, team_id: 120, player_id: 3, goals: 0, assists: 0 },
  { id: 7, match_id: 5, team_id: 150, player_id: 1, goals: 0, assists: 0 },
];

const goal = (id: number, matchId: number, scorer: number | null, assist: number | null): GoalEvent =>
  ({ id, match_id: matchId, team_id: 100, quarter: 1, goal_player_id: scorer, assist_player_id: assist, is_own_goal: false, video_timestamp: null, assist_type: null, goal_type: null, build_up_process: null }) as GoalEvent;

// March: 1 scores twice (one set up by 3 — different match later), July 12: nothing, July 26: 1 assists 3
const goalEvents: GoalEvent[] = [
  goal(1, 10, 1, 2),
  goal(2, 10, 1, null),
  goal(3, 11, null, null),
  goal(4, 12, 3, 1),
  goal(5, 5, 1, null), // last year — must not count
];

const quarters: MatchQuarter[] = [
  { id: 1, match_id: 10, quarter: 1, score_for: 2, score_against: 0, lineup: { GK: [2], DF: [], MF: [1], FW: [], _slot: { 1: "L-DM", 2: "GK" } } },
  { id: 2, match_id: 10, quarter: 2, score_for: 2, score_against: 1, lineup: { GK: [2], DF: [], MF: [1], FW: [], _slot: { 1: "L-DM", 2: "GK" } } },
  { id: 3, match_id: 11, quarter: 1, score_for: 1, score_against: 3, lineup: { GK: [], DF: [3], MF: [1], FW: [], _slot: { 1: "L-DM", 3: "LCB" } } },
  { id: 4, match_id: 12, quarter: 1, score_for: 2, score_against: 2, lineup: { GK: [], DF: [3], MF: [1], FW: [], _slot: { 1: "AM", 3: "LCB" } } },
] as MatchQuarter[];

const input = (over: Partial<RecapInput> = {}): RecapInput => ({
  playerId: 1,
  year: "2026",
  players,
  matches,
  teams,
  results,
  rosters,
  goalEvents,
  quarters,
  momByMatch: new Map([[10, 1], [12, 3]]),
  today: "2026-12-21",
  ...over,
});

describe("year recap", () => {
  it("counts only this year's played matches", () => {
    expect(yearMatches(matches, "2026", "2026-12-21").map(m => m.id)).toEqual([10, 11, 12]);
  });

  const r = buildRecap(input());

  it("sums the member's own season", () => {
    expect(r.apps).toBe(3);
    expect(r.clubMatches).toBe(3);
    expect(r.goals).toBe(2);
    expect(r.assists).toBe(1);
    expect(r.ap).toBe(3);
    expect({ w: r.wins, d: r.draws, l: r.losses, rate: r.winRate }).toEqual({ w: 1, d: 1, l: 1, rate: 33 });
    expect(r.margin).toBe(4 - 1 + (1 - 3) + (2 - 2));
  });

  it("spreads attack points over the months and finds the best one", () => {
    expect(r.byMonth[2]).toBe(2); // March: two goals
    expect(r.byMonth[6]).toBe(1); // July: one assist
    expect(r.bestMonth).toBe(3);
    expect(r.bestMonthAp).toBe(2);
  });

  it("picks the best match, position and partner", () => {
    expect(r.bestMatch?.id).toBe(10);
    expect(r.bestMatch).toMatchObject({ opponent: "종로FC", goals: 2, scoreFor: 4, scoreAgainst: 1, outcome: "win" });
    expect(r.position?.code).toBe("L-DM");
    expect(r.partner).toMatchObject({ playerId: 3, goals: 1 });
  });

  it("ranks the member against the squad and counts MOMs", () => {
    expect(r.attendanceRank).toEqual({ place: 1, of: 3 });
    expect(r.apRank?.place).toBe(1);
    expect(r.mom).toBe(1);
    expect(r.attendStreak).toBe(3);
  });

  it("writes a headline and lists the scenes to show", () => {
    expect(r.headline.year).toBe("2026");
    expect(headlineText(r.headline, false)).toContain("2026");
    expect(recapScenes(r)).toEqual(["intro", "apps", "attack", "bestMatch", "rating", "mom", "partner", "position", "record", "card"]);
  });

  it("tells the headline in either language, without leaving Korean behind", () => {
    const en = headlineText(r.headline, true);
    const ko = headlineText(r.headline, false);
    expect(en).not.toBe(ko);
    expect(en).not.toMatch(/[\uac00-\ud7a3]/); // no Hangul in the English line
    expect(ko).toMatch(/[\uac00-\ud7a3]/);
    // every headline a member can land on reads in both languages
    for (const key of ["none", "clutch", "topRating", "topAp", "everPresent", "goals", "assists", "wall", "regular", "points", "appearances"] as const) {
      const h = { key, year: "2026", n: 7 };
      expect(headlineText(h, true)).not.toMatch(/[\uac00-\ud7a3]/);
      expect(headlineText(h, true).length).toBeGreaterThan(3);
      expect(headlineText(h, false).length).toBeGreaterThan(3);
    }
  });

  it("tells futsal and football apart, and the split adds up to the whole", () => {
    // every fixture in this set is futsal, so there is one bucket and no extra scene
    expect(r.bySport.map(s => s.sport)).toEqual(["futsal"]);
    expect(r.bySport[0].apps).toBe(r.apps);
    expect(r.bySport[0].goals).toBe(r.goals);
    expect(r.bySport[0].assists).toBe(r.assists);
    expect(recapScenes(r)).not.toContain("sport");

    // make one of the three a football match: now both sports show, and the totals still agree
    const mixed = buildRecap(
      input({
        matches: matches.map(m => (m.id === 11 ? ({ ...m, match_format: "soccer11", match_type: "11:11 축구" } as Match) : m)),
      }),
    );
    expect(mixed.apps).toBe(r.apps);
    expect(mixed.bySport.map(s => s.sport).sort()).toEqual(["futsal", "soccer"]);
    expect(mixed.bySport.reduce((a, s) => a + s.apps, 0)).toBe(mixed.apps);
    expect(mixed.bySport.reduce((a, s) => a + s.goals, 0)).toBe(mixed.goals);
    expect(mixed.bySport.reduce((a, s) => a + s.assists, 0)).toBe(mixed.assists);
    expect(mixed.bySport.reduce((a, s) => a + s.quarters, 0)).toBe(mixed.quarters);
    expect(mixed.bySport.reduce((a, s) => a + s.wins + s.draws + s.losses, 0)).toBe(
      mixed.wins + mixed.draws + mixed.losses,
    );
    // most-played sport first
    expect(mixed.bySport[0].apps).toBeGreaterThanOrEqual(mixed.bySport[1].apps);
    expect(recapScenes(mixed)).toContain("sport");
  });

  it("gives a member who never played an empty recap, and guests none at all", () => {
    const none = buildRecap(input({ playerId: 2, year: "2025" }));
    expect(none.hasData).toBe(false);
    expect(recapScenes(none)).toEqual(["intro", "apps", "card"]);
    expect(buildRecap(input({ playerId: 9 })).hasData).toBe(false);
  });

  it("never counts a future fixture", () => {
    const early = buildRecap(input({ today: "2026-07-20" }));
    expect(early.clubMatches).toBe(2);
    expect(early.apps).toBe(2);
  });
});
