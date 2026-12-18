// Bunnies FC push notifications (Web Push to the installed app).
//
// POST { action, ... }
//   public-key                      → { publicKey }  VAPID key the browser subscribes with (made on first use)
//   subscribe   { subscription }    → save this device for the signed-in member
//   unsubscribe { endpoint }        → forget this device
//   test                            → "notifications are on" to the caller's own devices
//   stats                (admin)    → { devices, members, on, off, notJoined }  (member names by status)
//   notify       (admin) { kind: "match_created" | "match_result", matchId, force? }
//                (admin) { kind: "announce", title, body, url? }
//   reminders                       → sweep (idempotent; called by the daily schedule and by app opens):
//                                     announces upcoming fixtures nobody announced yet (daytime only —
//                                     e.g. a match added outside the admin form) and sends the
//                                     evening-before reminders for tomorrow's matches
import { createClient } from "npm:@supabase/supabase-js@2";
import { generateVapidKeys, sendWebPush, type PushSubscriptionKeys, type VapidKeys } from "./webpush.ts";
import {
  addDays, announceMessage, createdMessage, inDaytime, inReminderWindow, isPushEndpoint, kstDate, reminderMessage, resultMessage,
  type MatchInfo, type PushMessage,
} from "./messages.ts";

const SUBJECT = "https://bunnies.lovable.app";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type SubRow = { endpoint: string; p256dh: string; auth: string; user_id: string };
const toKeys = (r: SubRow): PushSubscriptionKeys => ({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } });

async function vapid(): Promise<VapidKeys> {
  const read = () => db.from("push_config").select("vapid_public, vapid_private_jwk").eq("id", 1).maybeSingle();
  const { data } = await read();
  if (data) return { publicKey: data.vapid_public, privateJwk: data.vapid_private_jwk };
  const keys = await generateVapidKeys();
  // if two first requests race, the primary key keeps one of them and both read it back
  await db.from("push_config").insert({ id: 1, vapid_public: keys.publicKey, vapid_private_jwk: keys.privateJwk });
  const { data: saved, error } = await read();
  if (error || !saved) throw new Error("push_config unavailable");
  return { publicKey: saved.vapid_public, privateJwk: saved.vapid_private_jwk };
}

async function caller(req: Request): Promise<{ id: string; isAdmin: boolean } | null> {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await db.auth.getUser(token);
  if (!data?.user) return null;
  const { data: roles } = await db.from("user_roles").select("role").eq("user_id", data.user.id);
  return { id: data.user.id, isAdmin: !!roles?.some(r => r.role === "admin") };
}

async function matchInfo(id: number): Promise<MatchInfo | null> {
  const { data: m } = await db.from("matches").select("id, date, venue_id, sub_venue, is_custom").eq("id", id).maybeSingle();
  if (!m) return null;
  const [{ data: teams }, { data: results }, venue] = await Promise.all([
    db.from("teams").select("id, name, is_ours").eq("match_id", id),
    db.from("results").select("team_id, score_for, score_against, result").eq("match_id", id),
    m.venue_id ? db.from("venues").select("name").eq("id", m.venue_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const ours = teams?.find(t => t.is_ours) ?? teams?.[0];
  const opp = teams?.find(t => !t.is_ours);
  const r = results?.find(x => x.team_id === ours?.id);
  const venueName = (venue.data as { name?: string } | null)?.name;
  return {
    id,
    date: m.date,
    isCustom: m.is_custom,
    opponent: opp?.name ?? null,
    venue: venueName ? `${venueName}${m.sub_venue ? ` ${m.sub_venue}` : ""}` : null,
    scoreFor: r?.score_for ?? null,
    scoreAgainst: r?.score_against ?? null,
    result: r?.result ?? null,
  };
}

/** Once per key: true if this call is the first to claim it. */
async function claim(key: string): Promise<boolean> {
  const { error } = await db.from("push_log").insert({ key });
  return !error;
}

/**
 * Runs a claimed send; if it throws or no device could be reached, the claim is released so the next
 * sweep (daily schedule / app opens) tries again instead of the notification being lost.
 */
async function sendClaimed(key: string, send: () => Promise<{ sent: number; attempted: number }>): Promise<number> {
  try {
    const r = await send();
    if (r.attempted > 0 && r.sent === 0) await db.from("push_log").delete().eq("key", key);
    return r.sent;
  } catch (e) {
    await db.from("push_log").delete().eq("key", key);
    throw e;
  }
}

/** Sends to every given device (20 at a time), drops devices the push service says are gone. */
async function deliver(rows: SubRow[], messageFor: (r: SubRow) => PushMessage | null): Promise<{ sent: number; attempted: number }> {
  const keys = await vapid();
  let sent = 0;
  let attempted = 0;
  const gone: string[] = [];
  for (let i = 0; i < rows.length; i += 20) {
    const batch = rows.slice(i, i + 20).flatMap(r => {
      const msg = messageFor(r);
      return msg ? [{ r, msg }] : [];
    });
    attempted += batch.length;
    const results = await Promise.all(
      batch.map(({ r, msg }) => sendWebPush(toKeys(r), msg, keys, SUBJECT, { topic: msg.tag, urgency: "high" })),
    );
    for (const res of results) {
      if (res.status >= 200 && res.status < 300) sent++;
      if (res.gone) gone.push(res.endpoint);
    }
  }
  if (gone.length) await db.from("push_subscriptions").delete().in("endpoint", gone);
  return { sent, attempted };
}

const allDevices = async () => ((await db.from("push_subscriptions").select("endpoint, p256dh, auth, user_id")).data ?? []) as SubRow[];

/** Upcoming fixtures that were never announced (the admin form announces instantly; this catches the rest). */
async function announceNewFixtures(now: number): Promise<number> {
  if (!inDaytime(now)) return 0;
  const today = kstDate(now);
  const { data: upcoming } = await db.from("matches").select("id").gte("date", today);
  if (!upcoming?.length) return 0;
  const { data: done } = await db.from("push_log").select("key").in("key", upcoming.map(m => `match_created:${m.id}`));
  const announced = new Set((done ?? []).map(d => d.key));
  let sent = 0;
  for (const { id } of upcoming) {
    const key = `match_created:${id}`;
    if (announced.has(key) || !(await claim(key))) continue;
    sent += await sendClaimed(key, async () => {
      const info = await matchInfo(id);
      return info ? deliver(await allDevices(), () => createdMessage(info)) : { sent: 0, attempted: 0 };
    });
  }
  return sent;
}

async function reminders(now: number) {
  if (!inReminderWindow(now)) return { sent: 0, reason: "outside the 17–22h window" };
  const tomorrow = addDays(kstDate(now), 1);
  const { data: matches } = await db.from("matches").select("id").eq("date", tomorrow);
  let sent = 0;
  for (const { id } of matches ?? []) {
    const key = `reminder:${id}`;
    if (!(await claim(key))) continue;
    sent += await sendClaimed(key, async () => {
      const info = await matchInfo(id);
      if (!info) return { sent: 0, attempted: 0 };
      const [devices, { data: profiles }, { data: votes }] = await Promise.all([
        allDevices(),
        db.from("profiles").select("id, player_id"),
        db.from("match_attendance").select("player_id, status").eq("match_id", id),
      ]);
      const playerOf = new Map((profiles ?? []).map(p => [p.id as string, p.player_id as number | null]));
      const attending = new Set((votes ?? []).filter(v => v.status === "attending").map(v => v.player_id));
      const answered = new Set((votes ?? []).map(v => v.player_id));
      return deliver(devices, d => {
        const pid = playerOf.get(d.user_id);
        if (pid != null && attending.has(pid)) return reminderMessage(info, true);
        if (pid != null && answered.has(pid)) return null; // said they can't come
        return reminderMessage(info, false);
      });
    });
  }
  return { sent };
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: "JSON body required" }, 400);
  }

  try {
    switch (body.action) {
      case "public-key":
        return json({ publicKey: (await vapid()).publicKey });

      case "subscribe": {
        const me = await caller(req);
        if (!me) return json({ error: "sign in first" }, 401);
        const sub = body.subscription as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | undefined;
        if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth || !isPushEndpoint(sub.endpoint)) {
          return json({ error: "not a push subscription" }, 400);
        }
        const { error } = await db.from("push_subscriptions").upsert(
          {
            user_id: me.id,
            endpoint: sub.endpoint,
            p256dh: sub.keys.p256dh,
            auth: sub.keys.auth,
            user_agent: String(body.userAgent ?? "").slice(0, 300),
            last_seen_at: new Date().toISOString(),
          },
          { onConflict: "endpoint" },
        );
        if (error) throw error;
        return json({ ok: true });
      }

      case "unsubscribe": {
        const me = await caller(req);
        if (!me) return json({ error: "sign in first" }, 401);
        await db.from("push_subscriptions").delete().eq("endpoint", String(body.endpoint ?? "")).eq("user_id", me.id);
        return json({ ok: true });
      }

      case "test": {
        const me = await caller(req);
        if (!me) return json({ error: "sign in first" }, 401);
        const mine = (await allDevices()).filter(d => d.user_id === me.id);
        const { sent } = await deliver(mine, () => ({
          title: "알림이 켜졌어요",
          body: "새 경기, 경기 전날 안내, 경기 결과를 이 기기로 알려드릴게요.",
          url: "/my",
          tag: "push-on",
        }));
        return json({ sent });
      }

      case "stats": {
        const me = await caller(req);
        if (!me?.isAdmin) return json({ error: "admins only" }, 403);
        const [devices, { data: profiles }, { data: players }] = await Promise.all([
          allDevices(),
          db.from("profiles").select("id, player_id"),
          db.from("players").select("id, name, is_active, is_member, is_guest"),
        ]);
        const devicesOf = new Map<string, number>();
        devices.forEach(d => devicesOf.set(d.user_id, (devicesOf.get(d.user_id) ?? 0) + 1));
        const accountsOf = new Map<number, string[]>();
        (profiles ?? []).forEach(p => {
          if (p.player_id != null) accountsOf.set(p.player_id, [...(accountsOf.get(p.player_id) ?? []), p.id]);
        });
        const on: string[] = [];
        const off: string[] = [];
        const notJoined: string[] = [];
        for (const p of players ?? []) {
          // active club members only: no guests (용병, 용병2 …) or non-members
          if (!p.is_active || p.is_member === false || p.is_guest || /^\s*용병\s*\d*\s*$/.test(p.name)) continue;
          const accounts = accountsOf.get(p.id);
          if (!accounts?.length) notJoined.push(p.name);
          else if (accounts.some(a => (devicesOf.get(a) ?? 0) > 0)) on.push(p.name);
          else off.push(p.name);
        }
        const ko = (a: string, b: string) => a.localeCompare(b, "ko");
        return json({
          devices: devices.length,
          members: devicesOf.size,
          on: on.sort(ko),
          off: off.sort(ko),
          notJoined: notJoined.sort(ko),
        });
      }

      case "notify": {
        const me = await caller(req);
        if (!me?.isAdmin) return json({ error: "admins only" }, 403);
        if (body.kind === "announce") {
          const title = String(body.title ?? "").trim();
          const text = String(body.body ?? "").trim();
          if (!title || !text) return json({ error: "title and body required" }, 400);
          const msg = announceMessage(title, text, String(body.url ?? "/"));
          return json({ sent: (await deliver(await allDevices(), () => msg)).sent });
        }
        const matchId = Number(body.matchId);
        if (!matchId || (body.kind !== "match_created" && body.kind !== "match_result")) {
          return json({ error: "kind and matchId required" }, 400);
        }
        const key = `${body.kind}:${matchId}`;
        const info = await matchInfo(matchId);
        if (!info) return json({ error: "match not found" }, 404);
        if (!body.force && !(await claim(key))) return json({ sent: 0, skipped: "already sent" });
        const msg = body.kind === "match_created" ? createdMessage(info) : resultMessage(info);
        const devices = await allDevices();
        const send = () => deliver(devices, () => msg);
        return json({ sent: body.force ? (await send()).sent : await sendClaimed(key, send) });
      }

      case "reminders": {
        const now = Date.now();
        const announced = await announceNewFixtures(now);
        return json({ announced, ...(await reminders(now)) });
      }

      default:
        return json({ error: "unknown action" }, 400);
    }
  } catch (e) {
    console.error("[push]", e);
    return json({ error: "push failed" }, 500);
  }
});
