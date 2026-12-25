import { eq } from "drizzle-orm";
import { sendNotification, WebPushError } from "web-push";
import { z } from "zod";
import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";

// Browsers only ever use their maker's push service, so nothing else is accepted.
const pushHosts =
  /^([\w-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.notify\.windows\.com)$/;

export const subscription = z.object({
  endpoint: z.url({ protocol: /^https$/, hostname: pushHosts }),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});

type Subscription = z.infer<typeof subscription>;

/** Devices replace a notification that has the same tag. ttl is how long to keep trying, in seconds. Opens Todos unless there's a url. `badge` is the number on the app's icon. */
type Message = { title: string; body: string; tag: string; ttl: number; url?: string; badge?: number };

export async function saveSubscription({ endpoint, keys }: Subscription) {
  const row = { endpoint, p256dh: keys.p256dh, auth: keys.auth };
  await db.insert(pushSubscriptions).values(row).onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: row });
}

export async function deleteSubscription(endpoint: string) {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
}

/** Returns whether the push service accepted it. */
export async function notify(device: Subscription, { ttl, ...message }: Message) {
  try {
    await sendNotification(device, JSON.stringify(message), {
      TTL: ttl,
      timeout: 10_000,
      vapidDetails: {
        subject: "https://monadtanson.vercel.app",
        publicKey: process.env.VAPID_PUBLIC_KEY!,
        privateKey: process.env.VAPID_PRIVATE_KEY!,
      },
    });
    return true;
  } catch (error) {
    const status = error instanceof WebPushError ? error.statusCode : undefined;
    if (status === 404 || status === 410) await deleteSubscription(device.endpoint); // Turned off on that device.
    else console.error("Push failed:", status ?? error);
    return false;
  }
}

/** Returns how many devices were sent it. */
export async function notifyAll(message: Message) {
  const devices = await db.select().from(pushSubscriptions);
  const sent = await Promise.all(devices.map(({ endpoint, ...keys }) => notify({ endpoint, keys }, message)));
  return sent.filter(Boolean).length;
}
