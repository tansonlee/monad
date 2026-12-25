import type { FormEvent } from "react";
import { plantFor } from "@/components/plants";
import { change } from "@/components/store";
import { newId, type Todo } from "@/lib/changes";
import { friendlyDate } from "@/lib/dates";
import type { NewChange } from "@/lib/sync";
import { DueDate } from "./due-date";
import styles from "./todos.module.css";

type Props = {
  todo: Todo;
  today: string;
  sprouted: boolean; // For Today, so it has started growing.
  open: boolean;
  onToggle: () => void;
  onFinish: () => void;
};

export function TodoItem({ todo, today, sprouted, open, onToggle, onFinish }: Props) {
  const { id, title, notes, dueDate, done, subtasks } = todo;
  const due = dueDate !== null && dueDate <= today;

  const patch = (values: Extract<NewChange, { type: "editTodo" }>["values"]) => change({ type: "editTodo", id, values });

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get("subtask")).trim();
    if (!title) return;
    change({ type: "addSubtask", id: newId(subtasks.at(-1)?.id), todoId: id, title });
    form.reset();
  }

  function remove() {
    if (confirm(`Delete “${title}”?`)) change({ type: "removeTodo", id });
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
      <div className={styles.line}>
        <button
          className={styles.check}
          aria-label={`${done ? "Reopen" : "Complete"} ${title}`}
          onClick={onFinish}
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
                  onChange={() => change({ type: "tickSubtask", id: s.id, done: !s.done })}
                />
                {s.title}
              </label>
              <button
                aria-label={`Delete subtask ${s.title}`}
                onClick={() => change({ type: "removeSubtask", id: s.id })}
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
    </li>
  );
}
