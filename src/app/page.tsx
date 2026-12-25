import { TodoApp } from "./todos/todo-app";
import styles from "./todos/todos.module.css";

export default function Todos() {
  return (
    <div className={styles.page}>
      <TodoApp />
    </div>
  );
}
