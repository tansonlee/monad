"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";
import * as todos from "@/lib/todos";

export async function addTodo(formData: FormData) {
  await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return;
  await todos.createTodo(title);
  refresh();
}

export async function toggleTodo(id: number) {
  await requireUser();
  await todos.toggleTodo(id);
  refresh();
}
