import { buildPushPayload, type PushSubscription } from "@block65/webcrypto-web-push";
import { getEnv } from "@/lib/env";
import { query } from "@/lib/db";

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
}

export function getVapidPublicKey(): string | undefined {
  return getEnv("VAPID_PUBLIC_KEY") || getEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY");
}

function getVapidConfig() {
  const publicKey = getVapidPublicKey();
  const privateKey = getEnv("VAPID_PRIVATE_KEY");
  const subject =
    getEnv("VAPID_SUBJECT") || "mailto:jassen@jassen-fuer-fortgeschrittene.ch";

  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

interface SubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

async function deliverToSubscriptions(
  rows: SubscriptionRow[],
  payload: PushNotificationPayload
): Promise<number> {
  const vapid = getVapidConfig();
  if (!vapid || rows.length === 0) return 0;

  const data = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/",
  });

  let sentCount = 0;

  await Promise.all(
    rows.map(async (row) => {
      try {
        const sub: PushSubscription = {
          endpoint: row.endpoint,
          expirationTime: null,
          keys: {
            p256dh: row.p256dh,
            auth: row.auth,
          },
        };

        const req = await buildPushPayload(
          {
            data,
            options: {
              ttl: 60 * 60 * 12,
              urgency: "high",
            },
          },
          sub,
          vapid
        );

        const res = await fetch(row.endpoint, {
          method: req.method,
          headers: req.headers,
          body: req.body,
        });

        if (res.status === 404 || res.status === 410) {
          // Abgelaufenes Abo sauber aufräumen
          await query(`delete from public.push_subscriptions where id = $1`, [
            row.id,
          ]);
        } else if (res.ok) {
          sentCount += 1;
        }
      } catch {
        // Einzelner fehlgeschlagener Push darf den Haupt-Flow nicht blockieren
      }
    })
  );

  return sentCount;
}

export async function sendPushToAllExcept(
  excludeUserId: string,
  payload: PushNotificationPayload
): Promise<number> {
  if (!getVapidConfig()) return 0;

  const { rows } = await query<SubscriptionRow>(
    `select id, endpoint, p256dh, auth
     from public.push_subscriptions
     where user_id <> $1`,
    [excludeUserId]
  );

  return deliverToSubscriptions(rows, payload);
}

export async function sendPushToUsers(
  userIds: string[],
  payload: PushNotificationPayload
): Promise<number> {
  if (!getVapidConfig() || userIds.length === 0) return 0;

  const { rows } = await query<SubscriptionRow>(
    `select id, endpoint, p256dh, auth
     from public.push_subscriptions
     where user_id = any($1::uuid[])`,
    [userIds]
  );

  return deliverToSubscriptions(rows, payload);
}
