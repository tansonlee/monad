import { Suspense } from "react";
import { Scene } from "@/components/scene";
import { requireUser } from "@/lib/auth";
import { dayOf } from "@/lib/dates";
import { listTodos } from "@/lib/todos";
import { visitorTimeZone } from "@/lib/visitor";
import { TodoApp } from "./todos/todo-app";
import styles from "./todos/todos.module.css";

export default function Todos() {
  return (
    <>
      <Suspense fallback={<Scene title="Todos" />}>
        <LoadedTodos />
      </Suspense>
    </>
  );
}

async function LoadedTodos() {
  await requireUser();
  const timeZone = await visitorTimeZone();
  return (
    <div className={styles.page}>
      <TodoApp items={await listTodos()} today={dayOf(new Date(), timeZone)} timeZone={timeZone} />
    </div>
  );
}
