"use server";

import { eq, not } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { todos } from "@/db/schema";

// No auth yet: these are callable by anyone who can reach the app.
export async function addTodo(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;
  await db.insert(todos).values({ title });
  refresh();
}

export async function toggleTodo(id: number) {
  await db.update(todos).set({ done: not(todos.done) }).where(eq(todos.id, id));
  refresh();
}
