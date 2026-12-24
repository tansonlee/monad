import { relations } from "drizzle-orm";
import { boolean, date, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const todos = pgTable("todos", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  title: text().notNull(),
  notes: text().notNull().default(""),
  dueDate: date("due_date"),
  today: boolean().notNull().default(false), // Hand-picked for the Today section.
  done: boolean().notNull().default(false),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const subtasks = pgTable("subtasks", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  todoId: integer("todo_id")
    .notNull()
    .references(() => todos.id, { onDelete: "cascade" }),
  title: text().notNull(),
  done: boolean().notNull().default(false),
});

export const todosRelations = relations(todos, ({ many }) => ({ subtasks: many(subtasks) }));
export const subtasksRelations = relations(subtasks, ({ one }) => ({
  todo: one(todos, { fields: [subtasks.todoId], references: [todos.id] }),
}));

/** One row per device that has reminders on. */
export const pushSubscriptions = pgTable("push_subscriptions", {
  endpoint: text().primaryKey(),
  p256dh: text().notNull(),
  auth: text().notNull(),
});
