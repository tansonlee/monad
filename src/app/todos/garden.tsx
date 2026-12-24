import type { Todo } from "@/lib/todos";
import styles from "./todos.module.css";

const plants = ["🌷", "🌻", "🌼", "🌹", "🍄", "🌵", "🌺", "🌸", "🪴", "🌳"];

/** Each finished todo gets its own plant. */
export const plantFor = (id: number) => plants[Math.abs(id) % plants.length];

/** A plant per todo finished today, a sprout per one left, and a butterfly once Today is clear. */
export function Garden({ grown, left }: { grown: Todo[]; left: number }) {
  return (
    <div className={styles.garden} role="img" aria-label={`Garden: ${grown.length} grown today, ${left} to go`}>
      {grown.map((todo) => (
        <span key={todo.id} className={styles.plant}>
          {plantFor(todo.id)}
        </span>
      ))}
      {Array.from({ length: left }, (_, i) => (
        <span key={`sprout-${i}`}>🌱</span>
      ))}
      {grown.length > 0 && left === 0 && <span className={styles.butterfly}>🦋</span>}
    </div>
  );
}
