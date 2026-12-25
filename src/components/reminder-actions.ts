"use server";

import type { z } from "zod";
import { requireUser } from "@/lib/auth";
import * as push from "@/lib/push";

type Subscription = z.infer<typeof push.subscription>;

export async function saveDevice(subscription: Subscription) {
  await requireUser();
  await push.saveSubscription(push.subscription.parse(subscription));
}

export async function turnOnReminders(subscription: Subscription) {
  await saveDevice(subscription);
  const sent = await push.notify(push.subscription.parse(subscription), {
    title: "Reminders are on 🌱",
    body: "You’ll hear from me in the evening if something needs you.",
    tag: "welcome",
    ttl: 60 * 60,
  });
  if (!sent) throw new Error("This device couldn’t be reached");
}

export async function removeDevice(endpoint: string) {
  await requireUser();
  await push.deleteSubscription(endpoint);
}
