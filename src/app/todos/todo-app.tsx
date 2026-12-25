"use client";

import { type FormEvent, useEffect, useOptimistic, useState } from "react";
import { Scene } from "@/components/scene";
import { plantFor } from "@/components/plants";
import { useSave } from "@/components/use-save";
import { dayOf } from "@/lib/dates";
import type { Todo } from "@/lib/todos";
import { addTodo, editTodo } from "./actions";
import { DueDate } from "./due-date";
import { type Patch, TodoItem } from "./todo-item";
import scene from "@/components/scene.module.css";
import styles from "./todos.module.css";

export function TodoApp({ items, today, timeZone }: { items: Todo[]; today: string; timeZone: string }) {
  const { failed, save } = useSave();
  const [todos, applyUpdate] = useOptimistic(items, (list: Todo[], update: (list: Todo[]) => Todo[]) => update(list));
  const [added, setAdded] = useState(0);
  const [byDate, setByDate] = useState(true);
  const [openId, setOpenId] = useState<number>();
  const [bloomed, setBloomed] = useState<Todo>();

  // Fields save when you leave them, but tapping a button on a phone can leave focus behind.
  useEffect(() => {
    function onClick({ target }: MouseEvent) {
      const control = (target as Element).closest("button, a");
      if (control && control !== document.activeElement) (document.activeElement as HTMLElement | null)?.blur();
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  /** Shows a change right away, then saves it. A failed save reverts by itself. */
  const run = (update: (list: Todo[]) => Todo[], work: () => Promise<void>) =>
    save(async () => {
      applyUpdate(update);
      await work();
    });

  function patch(todo: Todo, values: Patch) {
    const completedAt = values.done === undefined ? todo.completedAt : values.done ? new Date() : null;
    run(
      (list) => list.map((t) => (t.id === todo.id ? { ...t, ...values, completedAt } : t)),
      () => editTodo(todo.id, values),
    );
    if (values.done !== undefined) setBloomed(values.done ? todo : undefined);
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("title")).trim();
    if (!title) return;
    const values = { title, dueDate: String(data.get("dueDate") ?? "") || (data.has("today") ? today : null) };
    const draft = { ...values, id: -Date.now(), notes: "", done: false, completedAt: null, createdAt: new Date(), subtasks: [] };
    const input = form.querySelector("input")!;
    run(
      (list) => [...list, draft],
      () =>
        addTodo(values).catch((error) => {
          input.value ||= title; // So it doesn't have to be typed again.
          throw error;
        }),
    );
    form.reset();
    setAdded(added + 1);
    input.focus();
  }

  const open = todos.filter((t) => !t.done);
  open.sort((a, b) => (byDate && (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999")) || b.createdAt.getTime() - a.createdAt.getTime());
  const isToday = (t: Todo) => t.dueDate !== null && t.dueDate <= today;
  const forToday = open.filter(isToday);
  const later = open.filter((t) => !isToday(t));
  const done = todos
    .filter((t) => t.done)
    .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0));
  const grown = done.filter((t) => t.completedAt && dayOf(t.completedAt, timeZone) === today).reverse();

  const list = (items: Todo[], sprouted = false) => (
    <ul>
      {items.map((todo) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          today={today}
          sprouted={sprouted}
          open={todo.id === openId}
          onToggle={() => setOpenId(todo.id === openId ? undefined : todo.id)}
          patch={(values) => patch(todo, values)}
          run={run}
        />
      ))}
    </ul>
  );

  return (
    <>
      {/* One thing grown for each todo finished today, and one waiting for each left. */}
      <Scene title="Todos" mood={forToday.length ? "awake" : grown.length ? "happy" : "asleep"}>
        <span className="hidden">{`${grown.length} finished today, ${forToday.length} to go`}</span>
        {grown.map(({ id }) => (
          <span key={id} className={scene.grown} aria-hidden>
            {plantFor(id)}
          </span>
        ))}
        {forToday.map(({ id }) => (
          <span key={`next-${id}`} aria-hidden>
            🌱
          </span>
        ))}
      </Scene>

      <form onSubmit={add} className={styles.add}>
        <input name="title" placeholder="Plant a todo" aria-label="Add a todo" autoComplete="off" required />
        <div className={styles.options}>
          <label>
            <input type="checkbox" name="today" /> Today
          </label>
          <DueDate key={added} />
          <button className={styles.primary}>Add</button>
        </div>
      </form>

      {failed && <p role="alert">That didn’t save. Please try again.</p>}
      {open.length === 0 && <p className={styles.empty}>All clear.</p>}

      {open.length > 1 && (
        <select
          className={styles.sort}
          aria-label="Sort"
          value={byDate ? "due" : "added"}
          onChange={(event) => setByDate(event.target.value === "due")}
        >
          <option value="due">By due date</option>
          <option value="added">By date added</option>
        </select>
      )}

      {forToday.length > 0 && (
        <section>
          <h2>Today</h2>
          {list(forToday, true)}
        </section>
      )}

      {later.length > 0 && (
        <section>
          <h2>Later</h2>
          {list(later)}
        </section>
      )}

      {done.length > 0 && (
        <details>
          <summary>Done · {done.length}</summary>
          {list(done)}
        </details>
      )}

      {bloomed && (
        <div key={bloomed.id} role="status" className={styles.toast} onAnimationEnd={() => setBloomed(undefined)}>
          {plantFor(bloomed.id)} Done
          <button onClick={() => patch(bloomed, { done: false })}>Undo</button>
        </div>
      )}
    </>
  );
}
