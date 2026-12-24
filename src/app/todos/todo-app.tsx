"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { type FormEvent, startTransition, useEffect, useOptimistic, useState } from "react";
import { dayOf } from "@/lib/dates";
import type { Todo } from "@/lib/todos";
import { addTodo, editTodo } from "./actions";
import { DueDate } from "./due-date";
import { Garden, plantFor } from "./garden";
import { type Patch, TodoItem } from "./todo-item";
import styles from "./todos.module.css";

export function TodoApp({ items, today, timeZone }: { items: Todo[]; today: string; timeZone: string }) {
  const router = useRouter();
  const [todos, applyUpdate] = useOptimistic(items, (list: Todo[], update: (list: Todo[]) => Todo[]) => update(list));
  const [added, setAdded] = useState(0);
  const [byDate, setByDate] = useState(true);
  const [openId, setOpenId] = useState<number>();
  const [bloomed, setBloomed] = useState<Todo>();
  const [failed, setFailed] = useState(false);

  // Coming back to the app picks up a new day and changes made elsewhere.
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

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
  function run(update: (list: Todo[]) => Todo[], save: () => Promise<void>) {
    startTransition(async () => {
      applyUpdate(update);
      try {
        await save();
        setFailed(false);
      } catch (error) {
        unstable_rethrow(error); // Lets the redirect to /login through.
        setFailed(true);
      }
    });
  }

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
    const values = { title, dueDate: String(data.get("dueDate") ?? "") || null, today: data.has("today") };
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
  const isToday = (t: Todo) => t.today || (t.dueDate !== null && t.dueDate <= today);
  const forToday = open.filter(isToday);
  const later = open.filter((t) => !isToday(t));
  const done = todos
    .filter((t) => t.done)
    .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0));
  const grown = done.filter((t) => t.completedAt && dayOf(t.completedAt, timeZone) === today).reverse();

  const list = (items: Todo[]) => (
    <ul>
      {items.map((todo) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          today={today}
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
      <h1>Todos</h1>
      <Garden grown={grown} left={forToday.length} />

      <form onSubmit={add} className={styles.add}>
        <input name="title" placeholder="Add a todo" aria-label="Add a todo" autoComplete="off" required />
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
          {list(forToday)}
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
