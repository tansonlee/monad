import { z } from "zod";
import * as journal from "@/lib/journal";
import * as money from "@/lib/money";
import { realBanks } from "@/lib/plaid";
import * as reminders from "@/lib/reminders";
import * as todos from "@/lib/todos";
import * as transactions from "@/lib/transactions";
import * as trips from "@/lib/trips";
import { asAnswer, type Part, parts } from "./changes";

const number = z.int32().positive();
const { id } = transactions;

const newChange = z.discriminatedUnion("type", [
  todos.newTodo.extend({ type: z.literal("addTodo"), id: number }),
  z.object({ type: z.literal("editTodo"), id: number, values: todos.todoPatch }),
  z.object({ type: z.literal("removeTodo"), id: number }),
  todos.newSubtask.extend({ type: z.literal("addSubtask"), id: number }),
  z.object({ type: z.literal("tickSubtask"), id: number, done: z.boolean() }),
  z.object({ type: z.literal("removeSubtask"), id: number }),
  journal.rating.extend({ type: z.literal("rate") }),
  journal.ticking.extend({ type: z.literal("tick") }),
  journal.writing.extend({ type: z.literal("write") }),
  transactions.answered.extend({ type: z.literal("answer") }),
  z.object({ type: z.literal("payBack"), id, purchaseId: id }),
  z.object({ type: z.literal("rename"), id, to: z.string().trim().max(100) }),
  z.object({ type: z.literal("saveTrip"), trip: trips.trip }),
  z.object({ type: z.literal("removeTrip"), id: number }),
  trips.packing.extend({ type: z.literal("setTrip") }),
  reminders.reminding.extend({ type: z.literal("remind") }),
  // From before "answer". They can go once every device has opened a version with it.
  z.object({ type: z.literal("sort"), id, category: transactions.category, always: z.boolean() }),
  z.object({ type: z.literal("reset"), id, alsoRule: z.boolean() }),
  z.object({ type: z.literal("accept"), ids: z.array(id) }),
]);
export type NewChange = z.infer<typeof newChange>;

/** A change, and when it was made, which can be long before it arrives. */
const change = newChange.and(z.object({ at: z.iso.datetime() }));
export const request = z.object({ changes: z.array(z.unknown()).max(100), parts: z.array(z.enum(parts)) });

/** Saves one change. A device sends it again if the reply gets lost, so doing it twice has to be the same as once. */
export async function save(sent: unknown): Promise<unknown> {
  const it = change.parse(sent);
  switch (it.type) {
    case "addTodo":
      return todos.createTodo({ id: it.id, title: it.title, notes: it.notes, dueDate: it.dueDate, createdAt: new Date(it.at) });
    case "editTodo":
      return todos.updateTodo(it.id, it.values, new Date(it.at));
    case "removeTodo":
      return todos.deleteTodo(it.id);
    case "addSubtask":
      return todos.createSubtask({ id: it.id, todoId: it.todoId, title: it.title });
    case "tickSubtask":
      return todos.updateSubtask(it.id, { done: it.done });
    case "removeSubtask":
      return todos.deleteSubtask(it.id);
    case "rate":
      return journal.rate(it);
    case "tick":
      return journal.tick(it);
    case "write":
      return journal.write(it);
    case "answer":
      return transactions.saveAnswer(it);
    case "payBack":
      return transactions.payBack(it.id, it.purchaseId);
    case "rename":
      return transactions.renameItem(it.id, it.to);
    case "saveTrip":
      return trips.saveTrip(it.trip);
    case "removeTrip":
      return trips.removeTrip(it.id);
    case "setTrip":
      return trips.setTrip(it);
    case "remind":
      return reminders.setReminder(it);
    case "sort":
    case "reset":
    case "accept":
      return transactions.saveAnswer(asAnswer(it, await transactions.listRows()));
  }
  it satisfies never; // A new kind of change needs a case above.
}

async function loadMoney() {
  const [stored, banks, days, contributions] = await Promise.all([
    transactions.listRows(),
    money.listBanks(),
    money.netWorthByDay(),
    money.listContributions(),
  ]);
  return { ...stored, banks, days, contributions, real: realBanks };
}

async function loadSettings() {
  const { time, timeZone } = await reminders.getReminder();
  return { reminder: { time, timeZone } };
}

/** The latest of each part. */
export async function load(wanted: Part[]) {
  const [todoList, entries, all, settings] = await Promise.all([
    wanted.includes("todos") ? todos.listTodos() : undefined,
    wanted.includes("journal") ? journal.listEntries() : undefined,
    wanted.includes("money") ? loadMoney() : undefined,
    wanted.includes("settings") ? loadSettings() : undefined,
  ]);
  return { todos: todoList, journal: entries, money: all, settings };
}
