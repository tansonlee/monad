import { asc, eq, not } from "drizzle-orm";
import { db } from "@/db";
import { todos } from "@/db/schema";

export function listTodos(done?: boolean) {
  return db
    .select()
    .from(todos)
    .where(done === undefined ? undefined : eq(todos.done, done))
    .orderBy(asc(todos.done), asc(todos.id));
}

export async function createTodo(title: string) {
  const [todo] = await db.insert(todos).values({ title }).returning();
  return todo;
}

export async function updateTodo(id: number, values: { title?: string; done?: boolean }) {
  const [todo] = await db.update(todos).set(values).where(eq(todos.id, id)).returning();
  return todo;
}

export async function toggleTodo(id: number) {
  await db.update(todos).set({ done: not(todos.done) }).where(eq(todos.id, id));
}

export async function deleteTodo(id: number) {
  const [todo] = await db.delete(todos).where(eq(todos.id, id)).returning();
  return todo;
}
