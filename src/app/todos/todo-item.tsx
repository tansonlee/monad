import type { FormEvent } from "react";
import { plantFor } from "@/components/plants";
import { friendlyDate } from "@/lib/dates";
import type { Todo } from "@/lib/todos";
import { addSubtask, type editTodo, removeSubtask, removeTodo, toggleSubtask } from "./actions";
import { DueDate } from "./due-date";
import styles from "./todos.module.css";

export type Patch = Parameters<typeof editTodo>[1];

type Props = {
  todo: Todo;
  today: string;
  sprouted: boolean; // For Today, so it has started growing.
  open: boolean;
  onToggle: () => void;
  patch: (values: Patch) => void;
  run: (update: (list: Todo[]) => Todo[], save: () => Promise<void>) => void;
};

export function TodoItem({ todo, today, sprouted, open, onToggle, patch, run }: Props) {
  const { id, title, notes, dueDate, done, subtasks } = todo;
  const saving = id < 0; // Just added, so it has no real id yet.
  const due = dueDate !== null && dueDate <= today;

  const setSubtasks = (update: (list: Todo["subtasks"]) => Todo["subtasks"], save: () => Promise<void>) =>
    run((list) => list.map((t) => (t.id === id ? { ...t, subtasks: update(t.subtasks) } : t)), save);

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get("subtask")).trim();
    if (!title) return;
    const draft = { id: -Date.now(), todoId: id, title, done: false };
    setSubtasks((list) => [...list, draft], () => addSubtask(id, title));
    form.reset();
  }

  function remove() {
    if (confirm(`Delete “${title}”?`)) run((list) => list.filter((t) => t.id !== id), () => removeTodo(id));
  }

  const details = [
    dueDate && (
      <span key="due" className={!done && dueDate < today ? styles.overdue : undefined}>
        {friendlyDate(dueDate, today)}
      </span>
    ),
    subtasks.length > 0 && <span key="subtasks">{`${subtasks.filter((s) => s.done).length}/${subtasks.length}`}</span>,
    notes && <span key="notes">Note</span>,
  ].filter(Boolean);

  // Fields save when you leave them. Their keys reset them if the saved value changes.
  return (
    <li className={styles.item} data-done={done}>
      <fieldset disabled={saving}>
        <div className={styles.line}>
          <button
            className={styles.check}
            aria-label={`${done ? "Reopen" : "Complete"} ${title}`}
            onClick={() => patch({ done: !done })}
          >
            {done ? plantFor(id) : sprouted && "🌱"}
          </button>
          {open ? (
            <input
              key={title}
              className={styles.title}
              aria-label="Title"
              defaultValue={title}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              onBlur={(e) => {
                const value = e.target.value.trim();
                if (!value) e.target.value = title;
                else if (value !== title) patch({ title: value });
              }}
            />
          ) : (
            <button className={styles.title} aria-expanded={false} onClick={onToggle}>
              <span>{title}</span>
              {details.length > 0 && <small>{details}</small>}
            </button>
          )}
          {!done && !due && (
            <button
              className={styles.sun}
              aria-label={`Do today: ${title}`}
              title="Do today"
              onClick={() => patch({ dueDate: today })}
            >
              {"\u2600\uFE0E"}
            </button>
          )}
        </div>

        {open && (
          <div className={styles.details}>
            <textarea
              key={notes}
              rows={2}
              placeholder="Notes"
              aria-label="Notes"
              defaultValue={notes}
              onBlur={(e) => e.target.value !== notes && patch({ notes: e.target.value })}
            />
            {subtasks.map((s) => (
              <div key={s.id} className={styles.subtask}>
                <label>
                  <input
                    type="checkbox"
                    checked={s.done}
                    disabled={s.id < 0}
                    onChange={() =>
                      setSubtasks(
                        (list) => list.map((x) => (x.id === s.id ? { ...x, done: !s.done } : x)),
                        () => toggleSubtask(s.id, !s.done),
                      )
                    }
                  />
                  {s.title}
                </label>
                <button
                  aria-label={`Delete subtask ${s.title}`}
                  disabled={s.id < 0}
                  onClick={() => setSubtasks((list) => list.filter((x) => x.id !== s.id), () => removeSubtask(s.id))}
                >
                  ✕
                </button>
              </div>
            ))}
            <form onSubmit={add}>
              <input
                name="subtask"
                placeholder="Add a subtask"
                aria-label="Add a subtask"
                autoComplete="off"
                enterKeyHint="done"
              />
            </form>
            <div className={styles.actions}>
              <DueDate value={dueDate} onSave={(dueDate) => patch({ dueDate })} />
              <button className={styles.delete} onClick={remove}>
                Delete
              </button>
              <button onClick={onToggle}>Close</button>
            </div>
          </div>
        )}
      </fieldset>
    </li>
  );
}
