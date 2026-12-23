import { asc } from "drizzle-orm";
import { Suspense } from "react";
import { db } from "@/db";
import { todos } from "@/db/schema";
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
  const items = await db.select().from(todos).orderBy(asc(todos.done), asc(todos.id));
  return items.map(({ id, title, done }) => (
    <form key={id} action={toggleTodo.bind(null, id)}>
      <button className="todo" aria-pressed={done}>
        {done ? "☑" : "☐"} {title}
      </button>
    </form>
  ));
}
