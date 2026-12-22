import "server-only";
import webpush from "web-push";
import { z } from "zod";
import { requireUser, rateLimit } from "./auth";
import { check, db } from "./db";
import { env, ready } from "./env";
import { json, parseJson, readBody } from "./http";

/**
 * Phone and computer notifications (Web Push). A signed-in person turns them on in the app;
 * the browser hands us an address at its own push service, which we keep against their user.
 * We only ever send to the browser vendors' push services, never to any other address, and a
 * notification carries no message text: just "Krasis replied" and the ticket subject.
 */

const MAX_PER_USER = 12;
/** The push services of Chrome/Edge/Android, Firefox, Safari/iOS and Windows. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /(^|\.)push\.apple\.com$/, /\.notify\.windows\.com$/];

export function pushHostAllowed(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && PUSH_HOSTS.some((re) => re.test(u.hostname));
  } catch {
    return false;
  }
}

const subBody = z.object({
  endpoint: z.string().max(1000).refine(pushHostAllowed, "That isn't a browser push address."),
  keys: z.object({ p256dh: z.string().regex(/^[A-Za-z0-9_-]{40,200}$/), auth: z.string().regex(/^[A-Za-z0-9_-]{8,100}$/) }),
  device: z.string().trim().max(120).optional(),
});

/** POST /api/push/subscribe */
export async function pushSubscribe(req: Request) {
  const user = await requireUser(req);
  await rateLimit(`push-sub:${user.id}`, 30, 3600);
  const b = subBody.parse(parseJson(await readBody(req, 4 * 1024)));
  // One address belongs to one browser: if someone else signed in there before, it moves to this person.
  check(await db().from("push_subscriptions").delete().eq("endpoint", b.endpoint), "push");
  check(await db().from("push_subscriptions").insert({ user_id: user.id, endpoint: b.endpoint, p256dh: b.keys.p256dh, auth: b.keys.auth, device: b.device ?? null }), "push");
  // Keep the newest few per person.
  const rows = check(await db().from("push_subscriptions").select("id").eq("user_id", user.id).order("created_at", { ascending: false }), "push") as { id: string }[];
  const extra = rows.slice(MAX_PER_USER).map((r) => r.id);
  if (extra.length) check(await db().from("push_subscriptions").delete().in("id", extra), "push");
  return json(req, { ok: true });
}

/** POST /api/push/unsubscribe */
const unsubBody = z.object({ endpoint: z.string().max(1000) });
export async function pushUnsubscribe(req: Request) {
  const user = await requireUser(req);
  const b = unsubBody.parse(parseJson(await readBody(req, 2 * 1024)));
  check(await db().from("push_subscriptions").delete().eq("user_id", user.id).eq("endpoint", b.endpoint), "push");
  return json(req, { ok: true });
}

export type PushNote = { title: string; body: string; url: string; tag: string };

/** Send a note to every device these people turned notifications on for. Best effort, never throws. */
export async function pushTo(userIds: string[], note: PushNote): Promise<number> {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length || !ready.push()) return 0;
  const e = env();
  let sent = 0;
  try {
    const subs = check(await db().from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", ids).limit(200), "push") as { id: string; endpoint: string; p256dh: string; auth: string }[];
    const payload = JSON.stringify(note);
    await Promise.all(
      subs.map(async (s) => {
        if (!pushHostAllowed(s.endpoint)) return;
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
            vapidDetails: { subject: "mailto:contact@krasis.in", publicKey: e.VAPID_PUBLIC_KEY!, privateKey: e.VAPID_PRIVATE_KEY! },
            TTL: 60 * 60 * 24,
            urgency: "normal",
            timeout: 8000,
          });
          sent++;
          await db().from("push_subscriptions").update({ last_ok_at: new Date().toISOString() }).eq("id", s.id);
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          // 404/410: the person turned notifications off or the browser was reset.
          if (code === 404 || code === 410) await db().from("push_subscriptions").delete().eq("id", s.id);
        }
      }),
    );
  } catch {
    console.error("push failed");
  }
  return sent;
}
