import { supabase } from "@/integrations/supabase/client";
import { isIOS } from "@/lib/haptics";
import { isStandalone } from "@/lib/navMotion";

/**
 * Push notifications for members (Web Push to the installed app).
 * - unsupported:   this browser can't receive web push
 * - needs-install: iPhone/iPad in Safari — push only works from the Home Screen app (iOS 16.4+)
 * - denied:        the member blocked notifications in system settings
 * - off / on:      can subscribe / is subscribed on this device
 */
export type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on";

const supported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export async function getPushState(): Promise<PushState> {
  if (!supported()) return isIOS && !isStandalone() ? "needs-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    return sub && Notification.permission === "granted" ? "on" : "off";
  } catch {
    return "off";
  }
}

const toKey = (b64url: string) => {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64url.length + 3) % 4);
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
};

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("push", { body });
  if (error) throw error;
  return data as T;
}

/**
 * Must run straight from a tap: iOS only shows the permission prompt for a user gesture,
 * so the permission request is the very first await.
 */
export async function enablePush(): Promise<PushState> {
  if (!supported()) return getPushState();
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const reg = await navigator.serviceWorker.ready;
  const { publicKey } = await call<{ publicKey: string }>({ action: "public-key" });
  const existing = await reg.pushManager.getSubscription();
  const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(publicKey) }));
  await call({ action: "subscribe", subscription: sub.toJSON(), userAgent: navigator.userAgent });
  void call({ action: "test" }).catch(() => {});
  return "on";
}

export async function disablePush(): Promise<PushState> {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await call({ action: "unsubscribe", endpoint: sub.endpoint }).catch(() => {});
      await sub.unsubscribe();
    }
  } catch {
    /* already gone */
  }
  return getPushState();
}

/** Admin: tell members about a new fixture / a posted result (sent once per match), or a notice. */
export const notifyMatch = (kind: "match_created" | "match_result", matchId: number) =>
  call<{ sent?: number; skipped?: string }>({ action: "notify", kind, matchId });
export const notifyAnnouncement = (title: string, body: string, url = "/") =>
  call<{ sent?: number }>({ action: "notify", kind: "announce", title, body, url });
export interface PushStats {
  devices: number;
  members: number;
  /** active club members by notification status (names) */
  on?: string[];
  off?: string[];
  notJoined?: string[];
}
export const pushStats = () => call<PushStats>({ action: "stats" });

/**
 * Evening-before reminders also go out when anyone opens the app (the server sends each match's
 * reminder once, only 17–22h KST), so they arrive even if the daily schedule isn't set up.
 */
export function pokeReminders() {
  try {
    const key = "bfc:reminders-poke";
    const last = Number(localStorage.getItem(key) || 0);
    if (Date.now() - last < 60 * 60 * 1000) return;
    localStorage.setItem(key, String(Date.now()));
  } catch {
    /* storage blocked: still fine to call */
  }
  void supabase.functions.invoke("push", { body: { action: "reminders" } }).catch(() => {});
}
