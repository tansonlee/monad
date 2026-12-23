import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { listTodos } from "@/lib/todos";
import { addTodo, toggleTodo } from "./actions";

export default function Todos() {
  return (
    <>
      <h1>Todos</h1>
      <form action={addTodo} className="row">
        <input name="title" placeholder="Add a todo" aria-label="Add a todo" required />
        <button>Add</button>
      </form>
      <Suspense fallback={<p>Loading…</p>}>
        <TodoList />
      </Suspense>
    </>
  );
}

async function TodoList() {
  await requireUser();
  const items = await listTodos();
  return items.map(({ id, title, done }) => (
    <form key={id} action={toggleTodo.bind(null, id)}>
      <button className="todo" aria-pressed={done}>
        {done ? "☑" : "☐"} {title}
      </button>
    </form>
  ));
}
