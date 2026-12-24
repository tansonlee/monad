import { useState } from "react";
import styles from "./todos.module.css";

/** Just a button until there's a date to show or pick. */
export function DueDate({ value = null, onSave }: { value?: string | null; onSave?: (value: string | null) => void }) {
  const [picking, setPicking] = useState(false);

  if (!value && !picking) {
    return (
      <button type="button" onClick={() => setPicking(true)}>
        + Due date
      </button>
    );
  }
  return (
    <span className={styles.due}>
      <input
        type="date"
        name="dueDate"
        aria-label="Due date"
        autoFocus={picking}
        defaultValue={value ?? ""}
        onBlur={(e) => (e.target.value || null) !== value && onSave?.(e.target.value || null)}
      />
      <button
        type="button"
        aria-label="Remove due date"
        onClick={() => {
          setPicking(false);
          if (value) onSave?.(null);
        }}
      >
        ✕
      </button>
    </span>
  );
}
