import { relations } from "drizzle-orm";
import { type AnyPgColumn, boolean, date, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

export const todos = pgTable("todos", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  title: text().notNull(),
  notes: text().notNull().default(""),
  dueDate: date("due_date"),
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

/**
 * One row per bank login. Plaid connections are limited for life, so a bank can only be here once, and nothing
 * cascades: a connection can't be deleted while it has accounts.
 */
export const connections = pgTable("connections", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  institutionId: text("institution_id").notNull().unique(),
  itemId: text("item_id").unique(),
  accessToken: text("access_token"), // Encrypted. Empty only while connecting, or if that was cut off.
  cursor: text(), // Where the next transaction sync starts.
  error: text(), // Plaid's error code from the last sync.
  syncedAt: timestamp("synced_at", { withTimezone: true }),
});

export const accounts = pgTable("accounts", {
  id: text().primaryKey(), // Plaid's, like the transaction ids.
  connectionId: integer("connection_id")
    .notNull()
    .references(() => connections.id),
  name: text().notNull(),
  mask: text(),
  type: text().notNull(),
  subtype: text(), // Such as "roth" or "401k", to tell retirement from other investing.
  balance: numeric({ precision: 14, scale: 2, mode: "number" }).notNull(), // Negative when you owe it.
});

/** Where you went. If you only remember the month or the year, it's saved as all of it. */
export const trips = pgTable("trips", {
  id: integer().primaryKey(), // Made on your device.
  name: text().notNull(),
  countries: text().array().notNull(), // Two-letter codes, such as "PT".
  start: date().notNull(),
  end: date().notNull(),
});

export const transactions = pgTable("transactions", {
  id: text().primaryKey(),
  accountId: text("account_id")
    .notNull()
    .references(() => accounts.id),
  date: date().notNull(),
  amount: numeric({ precision: 14, scale: 2, mode: "number" }).notNull(), // Positive when money comes in.
  name: text().notNull(),
  description: text(), // As it reads on your statement.
  category: text(), // Plaid's guess, and how sure it is.
  confidence: text(),
  pending: boolean().notNull(),
  // Yours, so syncing never touches these.
  choice: text(), // The category you picked.
  nickname: text(), // What you renamed it to.
  paysBack: text("pays_back").references((): AnyPgColumn => transactions.id, { onDelete: "set null" }), // The purchase.
  tripId: integer("trip_id").references(() => trips.id, { onDelete: "set null" }),
});

/** "Always do this": every transaction with this name gets this category. */
export const rules = pgTable("rules", {
  name: text().primaryKey(), // Simplified by ruleName() in lib/sorting.ts.
  category: text(),
  nickname: text(), // Unused since December 2026. Drop it once nothing live reads it.
});

/** What went into a 401k from your pay. Kept out of transactions, because it never reaches your bank. */
export const contributions = pgTable("contributions", {
  id: text().primaryKey(), // Plaid's.
  accountId: text("account_id")
    .notNull()
    .references(() => accounts.id),
  date: date().notNull(),
  amount: numeric({ precision: 14, scale: 2, mode: "number" }).notNull(),
});

/** Each account's balance at the end of each day, for net worth over time. */
export const balances = pgTable(
  "balances",
  {
    accountId: text("account_id")
      .notNull()
      .references(() => accounts.id),
    day: date().notNull(),
    balance: numeric({ precision: 14, scale: 2, mode: "number" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.day] })],
);

/** One row per day. Ratings are 1 to 5 by area, such as {"Health": 4}, so areas can change without a migration. */
export const journal = pgTable("journal", {
  day: date().primaryKey(),
  text: text().notNull().default(""),
  ratings: jsonb().$type<Partial<Record<string, number>>>().notNull().default({}),
  extra: jsonb().$type<Partial<Record<string, string[]>>>().notNull().default({}), // Lists by area, such as {"People": ["Sam"]}.
});

/** Choices about the app itself, by name, so a new one doesn't need a migration. */
export const settings = pgTable("settings", {
  key: text().primaryKey(),
  value: jsonb().$type<Record<string, unknown>>().notNull(),
});
