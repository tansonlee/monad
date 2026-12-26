import { answer, isWaiting, keepAs, remember, toItems } from "@/lib/items";
import type { load, NewChange } from "@/lib/sync";

// Shared with the browser, so there's no database here.

export const parts = ["todos", "journal", "money", "settings"] as const;
export type Part = (typeof parts)[number];

/** The part each change belongs to, so it comes back up to date afterwards. */
export const partOf: Record<NewChange["type"], Part> = {
  addTodo: "todos",
  editTodo: "todos",
  removeTodo: "todos",
  addSubtask: "todos",
  tickSubtask: "todos",
  removeSubtask: "todos",
  rate: "journal",
  tick: "journal",
  write: "journal",
  answer: "money",
  payBack: "money",
  rename: "money",
  saveTrip: "money",
  removeTrip: "money",
  setTrip: "money",
  remind: "settings",
  sort: "money",
  reset: "money",
  accept: "money",
};

/** How it looks once it has been through JSON: dates are text. */
type Sent<T> = T extends Date ? string : T extends object ? { [K in keyof T]: Sent<T[K]> } : T;

/** What a device keeps a copy of. A part is missing until it first loads. */
export type Data = Partial<Sent<Awaited<ReturnType<typeof load>>>>;
export type Todo = NonNullable<Data["todos"]>[number];
export type Entry = NonNullable<Data["journal"]>[number];
export type Money = NonNullable<Data["money"]>;
export type Bank = Money["banks"][number];
export type Trip = Money["trips"][number];

const random = (below: number) => Math.floor(Math.random() * below);
/**
 * Made on the device, so something new can be used before it's sent, and sent twice without being added twice. Random,
 * so two devices don't pick the same one. `after` is the biggest id it should come after, which keeps steps in order.
 */
export const newId = (after = 0) => (after < 1e9 ? 1e9 + random(1e9) : after + 1 + random(1000));

/** Whether a day has anything in it. Clearing the last rating or tick empties it again. */
export const isWritten = ({ text, ratings, extra }: { text: string; ratings: object; extra: Partial<Record<string, string[]>> }) =>
  Boolean(text) || Object.values(ratings).some(Boolean) || Object.values(extra).some((list) => list?.length);

/**
 * Makes a change to words that may have changed somewhere else too. If yours can't replace what they were, both are kept,
 * one after the other. Doing it twice is the same as once.
 */
export function merge(now: string, was: string, text: string) {
  if (now === was || !now) return text;
  if (text === was || !text) return now;
  const gap = "\n\n";
  const has = (words: string) => (gap + now + gap).includes(gap + words + gap);
  if (has(text) && (!was || !has(was) || text.includes(was))) return now; // It's already there.
  if (!was || !has(was)) return now + gap + text;
  const at = (gap + now + gap).lastIndexOf(gap + was + gap);
  return now.slice(0, at) + text + now.slice(at + was.length);
}

type Older = Extract<NewChange, { type: "sort" | "reset" | "accept" }>;
/** A change made by an older version of the app, as it would be made now. */
export function asAnswer(change: Older, data: Parameters<typeof toItems>[0]): Extract<NewChange, { type: "answer" }> {
  const items = toItems(data);
  if (change.type === "accept") {
    return { type: "answer", keep: keepAs(items.filter((item) => change.ids.includes(item.id) && isWaiting(item) && item.category)) };
  }
  const item = items.find(({ id }) => id === change.id);
  if (!item) return { type: "answer" };
  if (change.type === "sort" && change.always) return answer(data, item, change.category);
  const row = { id: item.id, choice: change.type === "sort" ? change.category : null, paysBack: null };
  const forget = change.type === "reset" && change.alsoRule;
  return { type: "answer", row, ...(forget && remember(items, data.rules, item.place, null, item.id)) };
}

/** What the data looks like after a change. Matches save() in lib/sync.ts, which does it for real. */
export function apply(data: Data, change: NewChange & { at: string }): Data {
  const { todos, journal, money, settings } = data;
  const inTodos = (update: (list: Todo[]) => Todo[]): Data => ({ ...data, todos: todos && update(todos) });
  const inDay = (day: string, update: (entry: Entry) => Entry): Data => {
    if (!journal) return data;
    const entry = journal.find((each) => each.day === day) ?? { day, text: "", ratings: {}, extra: {} };
    const others = journal.filter((each) => each.day !== day);
    return { ...data, journal: [...others, update(entry)].filter(isWritten).sort((a, b) => b.day.localeCompare(a.day)) };
  };
  const inMoney = (id: string, values: Partial<Money["rows"][number]>): Data => ({
    ...data,
    money: money && { ...money, rows: money.rows.map((row) => (row.id === id ? { ...row, ...values } : row)) },
  });

  switch (change.type) {
    case "addTodo": {
      const { id, title, notes = "", dueDate = null } = change;
      const todo = { id, title, notes, dueDate, done: false, completedAt: null, createdAt: change.at, subtasks: [] };
      return inTodos((list) => (list.some((each) => each.id === id) ? list : [...list, todo]));
    }
    case "editTodo": {
      const { id, values } = change;
      return inTodos((list) =>
        list.map((todo) => {
          if (todo.id !== id) return todo;
          const completedAt = values.done === undefined ? todo.completedAt : values.done ? (todo.completedAt ?? change.at) : null;
          return { ...todo, ...values, completedAt };
        }),
      );
    }
    case "removeTodo":
      return inTodos((list) => list.filter(({ id }) => id !== change.id));
    case "addSubtask": {
      const { id, todoId, title } = change;
      return inTodos((list) =>
        list.map((todo) =>
          todo.id === todoId && !todo.subtasks.some((each) => each.id === id)
            ? { ...todo, subtasks: [...todo.subtasks, { id, todoId, title, done: false }] }
            : todo,
        ),
      );
    }
    case "tickSubtask":
      return inTodos((list) =>
        list.map((todo) => ({
          ...todo,
          subtasks: todo.subtasks.map((each) => (each.id === change.id ? { ...each, done: change.done } : each)),
        })),
      );
    case "removeSubtask":
      return inTodos((list) =>
        list.map((todo) => ({ ...todo, subtasks: todo.subtasks.filter(({ id }) => id !== change.id) })),
      );
    case "rate":
      return inDay(change.day, (entry) => ({ ...entry, ratings: { ...entry.ratings, [change.area]: change.score ?? undefined } }));
    case "tick":
      return inDay(change.day, (entry) => {
        const list = (entry.extra[change.area] ?? []).filter((item) => item !== change.item);
        return { ...entry, extra: { ...entry.extra, [change.area]: change.on ? [...list, change.item] : list } };
      });
    case "write":
      return inDay(change.day, (entry) => ({ ...entry, text: merge(entry.text, change.was, change.text) }));
    case "remind": {
      const { timeZone, time = settings?.reminder.time } = change;
      return { ...data, settings: settings && time ? { ...settings, reminder: { time, timeZone } } : settings };
    }
    case "answer": {
      if (!money) return data;
      const { row: one, keep = [], rule } = change;
      const kept = new Map(keep.flatMap(({ ids, ...how }) => ids.map((id) => [id, how])));
      const rows = money.rows.map((row) => {
        if (row.id === one?.id) return { ...row, ...one };
        const how = kept.get(row.id);
        return how && how.from === row.choice && !row.paysBack ? { ...row, choice: how.to } : row;
      });
      const others = money.rules.filter(({ name }) => name !== rule?.name);
      const rules = rule?.category === undefined ? others : [...others, { name: rule.name, category: rule.category }];
      return { ...data, money: { ...money, rows, rules } };
    }
    case "payBack":
      return inMoney(change.id, { choice: null, paysBack: change.purchaseId });
    case "rename":
      return inMoney(change.id, { nickname: change.to || null });
    case "saveTrip": {
      const others = money?.trips?.filter(({ id }) => id !== change.trip.id) ?? [];
      return { ...data, money: money && { ...money, trips: [...others, change.trip].sort((a, b) => b.start.localeCompare(a.start) || a.id - b.id) } };
    }
    case "removeTrip": {
      if (!money) return data;
      const rows = money.rows.map((row) => (row.tripId === change.id ? { ...row, tripId: null } : row));
      return { ...data, money: { ...money, rows, trips: money.trips.filter(({ id }) => id !== change.id) } };
    }
    case "setTrip":
      return inMoney(change.id, { tripId: change.tripId });
    case "sort":
    case "reset":
    case "accept":
      return money ? apply(data, { ...asAnswer(change, money), at: change.at }) : data;
  }
  change satisfies never; // A new kind of change needs a case above.
  return data; // From another version of the app. The server decides.
}
