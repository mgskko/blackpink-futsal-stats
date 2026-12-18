import { describe, expect, it } from "vitest";
import {
  addDays, createdMessage, inReminderWindow, isPushEndpoint, kstDate, koDate, reminderMessage, resultMessage,
} from "../../supabase/functions/push/messages";

const match = { id: 82, date: "2026-12-20", isCustom: false, opponent: "종로FC", venue: "중앙고등학교" };

describe("push notification copy", () => {
  it("dates read the Korean way", () => {
    expect(koDate("2026-12-20")).toBe("12월 20일(일)");
    expect(koDate("2026-12-19")).toBe("12월 19일(토)");
  });
  it("new fixture asks for attendance and opens the match", () => {
    const m = createdMessage(match);
    expect(m.body).toBe("12월 20일(일) 종로FC전, 중앙고등학교. 참석 여부를 알려주세요.");
    expect(m.url).toBe("/match/82");
  });
  it("evening-before reminder differs for attendees and people who haven't answered", () => {
    expect(reminderMessage(match, true).body).toBe("12월 20일(일) 종로FC전, 중앙고등학교에서 만나요.");
    expect(reminderMessage(match, false).title).toBe("내일 경기, 오시나요?");
  });
  it("result headline carries the score and outcome", () => {
    expect(resultMessage({ ...match, scoreFor: 7, scoreAgainst: 1, result: "승" }).title).toBe("버니즈 7:1 종로FC 승리");
    expect(resultMessage({ ...match, isCustom: true }).title).toBe("자체전 기록이 올라왔어요");
  });
  it("uses Korea time for 'tomorrow' and the 17–22h window", () => {
    const at = (iso: string) => Date.parse(iso);
    expect(kstDate(at("2026-12-18T15:30:00Z"))).toBe("2026-12-19"); // 00:30 KST next day
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(inReminderWindow(at("2026-12-19T09:00:00Z"))).toBe(true); // 18:00 KST
    expect(inReminderWindow(at("2026-12-19T13:30:00Z"))).toBe(false); // 22:30 KST
  });
  it("only delivers to real push services", () => {
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/QH8")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(isPushEndpoint("https://evil.example.com/fcm.googleapis.com")).toBe(false);
    expect(isPushEndpoint("http://fcm.googleapis.com/x")).toBe(false);
  });
});

describe("sweep timing", () => {
  it("announces newly found fixtures only in Korean daytime", async () => {
    const { inDaytime } = await import("../../supabase/functions/push/messages");
    expect(inDaytime(Date.parse("2026-12-18T06:30:00Z"))).toBe(true); // 15:30 KST
    expect(inDaytime(Date.parse("2026-12-18T17:00:00Z"))).toBe(false); // 02:00 KST
  });
});
