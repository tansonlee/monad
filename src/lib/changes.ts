import { toItems, toSort } from "@/lib/items";
import { type Category, ruleName } from "@/lib/sorting";
import type { load, NewChange } from "@/lib/sync";

// Shared with the browser, so there's no database here.

export const parts = ["todos", "journal", "money"] as const;
export type Part = (typeof parts)[number];

/** How it looks once it has been through JSON: dates are text. */
type Sent<T> = T extends Date ? string : T extends object ? { [K in keyof T]: Sent<T[K]> } : T;

/** What a device keeps a copy of. A part is missing until it first loads. */
export type Data = Partial<Sent<Awaited<ReturnType<typeof load>>>>;
export type Todo = NonNullable<Data["todos"]>[number];
export type Entry = NonNullable<Data["journal"]>[number];
export type Money = NonNullable<Data["money"]>;
export type Bank = Money["banks"][number];

const random = (below: number) => Math.floor(Math.random() * below);
/**
 * Made on the device, so something new can be used before it's sent, and sent twice without being added twice. Random,
 * so two devices don't pick the same one. `after` is the biggest id it should come after, which keeps steps in order.
 */
export const newId = (after = 0) => (after < 1e9 ? 1e9 + random(1e9) : after + 1 + random(1000));

/** What the data looks like after a change. Matches save() in lib/sync.ts, which does it for real. */
export function apply(data: Data, change: NewChange & { at: string }): Data {
  const { todos, journal, money } = data;
  const inTodos = (update: (list: Todo[]) => Todo[]): Data => ({ ...data, todos: todos && update(todos) });
  const inDay = (day: string, update: (entry: Entry) => Entry): Data => {
    if (!journal) return data;
    const entry = journal.find((each) => each.day === day) ?? { day, text: "", ratings: {}, extra: {} };
    const others = journal.filter((each) => each.day !== day);
    return { ...data, journal: [...others, update(entry)].sort((a, b) => b.day.localeCompare(a.day)) };
  };
  type Row = Money["rows"][number];
  const inMoney = (ids: string[], update: (row: Row) => Partial<Row>, rule?: Partial<Omit<Money["rules"][number], "name">>): Data => {
    if (!money) return data;
    const row = money.rows.find(({ id }) => ids.includes(id));
    if (!row) return data;
    const name = ruleName(row.name);
    const old = money.rules.find((each) => each.name === name) ?? { name, category: null, nickname: null };
    return {
      ...data,
      money: {
        ...money,
        rows: money.rows.map((each) => (ids.includes(each.id) ? { ...each, ...update(each) } : each)),
        rules: rule ? [...money.rules.filter((each) => each !== old), { ...old, ...rule }] : money.rules,
      },
    };
  };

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
    case "sort": {
      const { id, category, always } = change;
      return inMoney([id], () => ({ choice: category, paysBack: null }), always ? { category } : undefined);
    }
    case "payBack":
      return inMoney([change.id], () => ({ choice: null, paysBack: change.purchaseId }));
    case "reset":
      return inMoney([change.id], () => ({ choice: null, paysBack: null }), change.alsoRule ? { category: null } : undefined);
    case "rename": {
      const nickname = change.to || null;
      return inMoney([change.id], () => ({ nickname: change.always ? null : nickname }), change.always ? { nickname } : undefined);
    }
    case "accept": {
      if (!money) return data;
      const guesses = toSort(toItems(money)).waiting.filter(({ id, state }) => state === "guess" && change.ids.includes(id));
      const choices = new Map(guesses.map(({ id, category }) => [id, category as Category]));
      return inMoney([...choices.keys()], ({ id }) => ({ choice: choices.get(id) }));
    }
  }
  return data; // From another version of the app. The server decides.
}
