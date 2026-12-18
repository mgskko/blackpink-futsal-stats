import { supabase } from "@/integrations/supabase/client";
import { isGuestPlayer } from "@/lib/guests";

/**
 * Member activity: signed-in members leave one "seen" mark per app open (at most hourly per device),
 * stored per Korean calendar day. Admins see when each member last opened the app and on how many
 * days lately. Only dates are kept — not which screens were viewed.
 */

const THROTTLE_MS = 60 * 60 * 1000;

export function touchVisit(userId: string) {
  try {
    const key = `bfc:visit:${userId}`;
    if (Date.now() - Number(localStorage.getItem(key) || 0) < THROTTLE_MS) return;
    localStorage.setItem(key, String(Date.now()));
  } catch {
    /* storage blocked: still record */
  }
  // touch_visit() is a security-definer RPC that only ever writes the caller's own row.
  // The query builder is only a thenable (no .catch), so adopt it into a real promise first.
  try {
    const call = (supabase as unknown as { rpc: (fn: string) => PromiseLike<unknown> }).rpc("touch_visit");
    Promise.resolve(call).catch(() => {});
  } catch {
    /* tracking must never break the app */
  }
}

export interface VisitRow {
  user_id: string;
  /** YYYY-MM-DD, Korea */
  day: string;
  opens: number;
  last_seen_at: string;
}
export interface ProfileRow {
  id: string;
  player_id: number | null;
  nickname: string | null;
  display_name: string | null;
}
export interface PlayerRow {
  id: number;
  name: string;
  is_active: boolean;
  is_member?: boolean | null;
  is_guest?: boolean | null;
}

export interface MemberActivity {
  name: string;
  /** ISO time of the latest open, null when never seen since tracking began */
  lastSeen: string | null;
  /** distinct days with an open in the last 7 / 30 days (today included) */
  days7: number;
  days30: number;
  joined: boolean;
}

const KST = 9 * 3600 * 1000;
const kstDay = (t: number) => new Date(t + KST).toISOString().slice(0, 10);

/** One row per active club member (accounts linked to the same player are merged), most recent first. */
export function summarizeActivity(visits: VisitRow[], profiles: ProfileRow[], players: PlayerRow[], now = Date.now()): MemberActivity[] {
  const since7 = kstDay(now - 6 * 86_400_000);
  const since30 = kstDay(now - 29 * 86_400_000);
  const playerOfUser = new Map(profiles.map(p => [p.id, p.player_id]));
  const byPlayer = new Map<number, { last: string | null; days: Set<string> }>();
  for (const v of visits) {
    const pid = playerOfUser.get(v.user_id);
    if (pid == null) continue;
    const e = byPlayer.get(pid) ?? { last: null, days: new Set<string>() };
    if (!e.last || v.last_seen_at > e.last) e.last = v.last_seen_at;
    e.days.add(v.day);
    byPlayer.set(pid, e);
  }
  const linked = new Set(profiles.map(p => p.player_id).filter((x): x is number => x != null));
  return players
    .filter(p => p.is_active && p.is_member !== false && !isGuestPlayer(p))
    .map(p => {
      const e = byPlayer.get(p.id);
      const days = e ? [...e.days] : [];
      return {
        name: p.name,
        lastSeen: e?.last ?? null,
        days7: days.filter(d => d >= since7).length,
        days30: days.filter(d => d >= since30).length,
        joined: linked.has(p.id),
      };
    })
    .sort((a, b) => (b.lastSeen ?? "").localeCompare(a.lastSeen ?? "") || a.name.localeCompare(b.name, "ko"));
}

/** "방금", "3시간 전", "어제", "5일 전", "12월 3일" */
export function agoKo(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  const mins = Math.floor((now - t) / 60_000);
  if (mins < 10) return "방금";
  if (mins < 60) return `${mins}분 전`;
  const today = kstDay(now);
  const day = kstDay(t);
  if (day === today) return `${Math.floor(mins / 60)}시간 전`;
  const days = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);
  if (days === 1) return "어제";
  if (days < 14) return `${days}일 전`;
  const [, m, d] = day.split("-").map(Number);
  return `${m}월 ${d}일`;
}
