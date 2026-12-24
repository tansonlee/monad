import { and, asc, desc, eq, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { subtasks, todos } from "@/db/schema";

const title = z.string().trim().min(1);

const fields = z.object({
  title,
  notes: z.string(),
  dueDate: z.iso.date().nullable().describe("YYYY-MM-DD, or null for no due date"),
  today: z.boolean().describe("Hand-pick for the Today section. Todos that are due or overdue appear there anyway."),
});

export const newTodo = fields.partial().required({ title: true });
export const todoPatch = fields.extend({ done: z.boolean() }).partial();
export const newSubtask = z.object({ todoId: z.int32().positive(), title });
export const subtaskPatch = z.object({ title, done: z.boolean() }).partial();

export type Todo = Awaited<ReturnType<typeof listTodos>>[number];

export function listTodos(done?: boolean) {
  return db.query.todos.findMany({
    where: done === undefined ? undefined : eq(todos.done, done),
    orderBy: asc(todos.id),
    with: { subtasks: { orderBy: asc(subtasks.id) } },
  });
}

/** Open todos due by this day, including overdue ones. The most recently due come first. */
export function listDue(day: string) {
  return db
    .select({ title: todos.title })
    .from(todos)
    .where(and(lte(todos.dueDate, day), eq(todos.done, false)))
    .orderBy(desc(todos.dueDate), asc(todos.id));
}

export async function createTodo(values: z.infer<typeof newTodo>) {
  const [todo] = await db.insert(todos).values(values).returning();
  return todo;
}

export async function updateTodo(id: number, values: z.infer<typeof todoPatch>) {
  const completedAt =
    values.done === undefined ? undefined : values.done ? sql`coalesce(${todos.completedAt}, now())` : null;
  const [todo] = await db.update(todos).set({ ...values, completedAt }).where(eq(todos.id, id)).returning();
  return todo;
}

export async function deleteTodo(id: number) {
  const [todo] = await db.delete(todos).where(eq(todos.id, id)).returning();
  return todo;
}

export async function createSubtask(values: z.infer<typeof newSubtask>) {
  const [subtask] = await db
    .insert(subtasks)
    .values(values)
    .returning()
    .catch((error) => {
      if (error.cause?.code === "23503") return []; // No such todo.
      throw error;
    });
  return subtask;
}

export async function updateSubtask(id: number, values: z.infer<typeof subtaskPatch>) {
  const [subtask] = await db.update(subtasks).set(values).where(eq(subtasks.id, id)).returning();
  return subtask;
}

export async function deleteSubtask(id: number) {
  const [subtask] = await db.delete(subtasks).where(eq(subtasks.id, id)).returning();
  return subtask;
}
