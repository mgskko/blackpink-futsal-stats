import { describe, expect, it } from "vitest";
import { agoKo, summarizeActivity } from "./activity";

const NOW = Date.parse("2026-12-18T07:00:00Z"); // 16:00 KST
const players = [
  { id: 1, name: "고명석", is_active: true, is_member: true },
  { id: 2, name: "윤태규", is_active: true, is_member: true },
  { id: 3, name: "이래현", is_active: true, is_member: true },
  { id: 4, name: "용병2", is_active: true, is_member: true },
  { id: 5, name: "휴면회원", is_active: false, is_member: true },
];
const profiles = [
  { id: "u1", player_id: 1, nickname: null, display_name: null },
  { id: "u1b", player_id: 1, nickname: null, display_name: null }, // second account, same player
  { id: "u2", player_id: 2, nickname: null, display_name: null },
];
const visits = [
  { user_id: "u1", day: "2026-12-18", opens: 3, last_seen_at: "2026-12-18T06:30:00Z" },
  { user_id: "u1b", day: "2026-12-17", opens: 1, last_seen_at: "2026-12-17T12:00:00Z" },
  { user_id: "u1", day: "2026-12-01", opens: 1, last_seen_at: "2026-12-01T12:00:00Z" },
  { user_id: "u2", day: "2026-11-30", opens: 1, last_seen_at: "2026-11-30T12:00:00Z" },
];

describe("member activity", () => {
  const rows = summarizeActivity(visits, profiles, players, NOW);
  it("merges accounts of the same member and counts distinct days", () => {
    expect(rows[0]).toMatchObject({ name: "고명석", lastSeen: "2026-12-18T06:30:00Z", days7: 2, days30: 3, joined: true });
  });
  it("lists only active club members, guests excluded, never-seen last", () => {
    expect(rows.map(r => r.name)).toEqual(["고명석", "윤태규", "이래현"]);
    expect(rows[1]).toMatchObject({ days7: 0, days30: 1 });
    expect(rows[2]).toMatchObject({ lastSeen: null, joined: false });
  });
  it("speaks relative time in Korean, in Korea time", () => {
    expect(agoKo("2026-12-18T06:55:00Z", NOW)).toBe("방금");
    expect(agoKo("2026-12-18T03:00:00Z", NOW)).toBe("4시간 전");
    expect(agoKo("2026-12-17T12:00:00Z", NOW)).toBe("어제");
    expect(agoKo("2026-12-13T12:00:00Z", NOW)).toBe("5일 전");
    expect(agoKo("2026-11-30T12:00:00Z", NOW)).toBe("11월 30일");
  });
});
