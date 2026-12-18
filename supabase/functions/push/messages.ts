/** Notification copy and Korea-time helpers (pure, unit-tested from src/lib/pushMessages.test.ts). */

export interface MatchInfo {
  id: number;
  /** YYYY-MM-DD */
  date: string;
  isCustom: boolean;
  opponent: string | null;
  venue: string | null;
  scoreFor?: number | null;
  scoreAgainst?: number | null;
  /** 승 / 무 / 패 */
  result?: string | null;
}

export interface PushMessage {
  title: string;
  body: string;
  /** in-app path opened when the notification is tapped */
  url: string;
  /** same tag replaces the earlier notification for that match on the phone */
  tag: string;
}

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const KST_OFFSET_MS = 9 * 3600 * 1000;

/** "12월 20일(토)" */
export function koDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}월 ${d}일(${dow})`;
}

/** Calendar date in Korea for an instant. */
export const kstDate = (now: number): string => new Date(now + KST_OFFSET_MS).toISOString().slice(0, 10);
export const kstHour = (now: number): number => new Date(now + KST_OFFSET_MS).getUTCHours();
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
/** Daytime in Korea (08:00–21:59): new-fixture announcements found by the sweep wait for it. */
export const inDaytime = (now: number): boolean => {
  const h = kstHour(now);
  return h >= 8 && h < 22;
};

/** The evening before a match: 17:00–21:59 in Korea. */
export const inReminderWindow = (now: number): boolean => {
  const h = kstHour(now);
  return h >= 17 && h < 22;
};

const versus = (m: MatchInfo) => (m.isCustom ? "자체전" : `${m.opponent ?? "상대팀"}전`);

export function createdMessage(m: MatchInfo): PushMessage {
  return {
    title: "새 경기가 잡혔어요",
    body: `${koDate(m.date)} ${versus(m)}${m.venue ? `, ${m.venue}` : ""}. 참석 여부를 알려주세요.`,
    url: `/match/${m.id}`,
    tag: `match-${m.id}`,
  };
}

/** `attending`: voted to come (gets the meet-up note); otherwise a nudge to answer. */
export function reminderMessage(m: MatchInfo, attending: boolean): PushMessage {
  return attending
    ? {
        title: "내일 경기 있어요",
        body: `${koDate(m.date)} ${versus(m)}${m.venue ? `, ${m.venue}에서 만나요.` : "이에요."}`,
        url: `/match/${m.id}`,
        tag: `match-${m.id}`,
      }
    : {
        title: "내일 경기, 오시나요?",
        body: `${koDate(m.date)} ${versus(m)}이에요. 참석 여부를 알려주세요.`,
        url: `/match/${m.id}`,
        tag: `match-${m.id}`,
      };
}

const RESULT_WORD: Record<string, string> = { 승: "승리", 무: "무승부", 패: "패배" };

export function resultMessage(m: MatchInfo): PushMessage {
  const hasScore = m.scoreFor != null && m.scoreAgainst != null;
  const title = m.isCustom
    ? "자체전 기록이 올라왔어요"
    : hasScore
      ? `버니즈 ${m.scoreFor}:${m.scoreAgainst} ${m.opponent ?? "상대팀"}${m.result && RESULT_WORD[m.result] ? ` ${RESULT_WORD[m.result]}` : ""}`
      : `${versus(m)} 기록이 올라왔어요`;
  return {
    title,
    body: "경기 기록과 평점이 올라왔어요. MOM 투표도 열렸어요.",
    url: `/match/${m.id}`,
    tag: `match-${m.id}`,
  };
}

export function announceMessage(title: string, body: string, url = "/"): PushMessage {
  return { title: title.trim().slice(0, 60), body: body.trim().slice(0, 240), url: url.startsWith("/") ? url : "/", tag: `notice-${Date.now()}` };
}

/** Push services we deliver to. Anything else is refused so the server never posts to arbitrary hosts. */
const PUSH_HOSTS = ["fcm.googleapis.com", "web.push.apple.com", "push.services.mozilla.com", "notify.windows.com", "push.apple.com"];
export function isPushEndpoint(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && PUSH_HOSTS.some(h => u.hostname === h || u.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}
