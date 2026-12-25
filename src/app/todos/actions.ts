"use server";

import { refresh } from "next/cache";
import type { z } from "zod";
import { requireUser } from "@/lib/auth";
import * as push from "@/lib/push";
import * as db from "@/lib/todos";

export async function addTodo(values: z.infer<typeof db.newTodo>) {
  await requireUser();
  await db.createTodo(db.newTodo.parse(values));
  refresh();
}

export async function editTodo(id: number, values: z.infer<typeof db.todoPatch>) {
  await requireUser();
  await db.updateTodo(id, db.todoPatch.parse(values));
  refresh();
}

export async function removeTodo(id: number) {
  await requireUser();
  await db.deleteTodo(id);
  refresh();
}

export async function addSubtask(todoId: number, title: string) {
  await requireUser();
  await db.createSubtask(db.newSubtask.parse({ todoId, title }));
  refresh();
}

export async function toggleSubtask(id: number, done: boolean) {
  await requireUser();
  await db.updateSubtask(id, db.subtaskPatch.parse({ done }));
  refresh();
}

export async function removeSubtask(id: number) {
  await requireUser();
  await db.deleteSubtask(id);
  refresh();
}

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
