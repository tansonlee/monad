import { headers } from "next/headers";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { dayOf } from "@/lib/dates";
import { listTodos } from "@/lib/todos";
import { Reminders } from "./reminders";
import { TodoApp } from "./todo-app";
import styles from "./todos.module.css";

export default function Todos() {
  return (
    <div className={styles.page}>
      <Suspense fallback={<h1>Todos</h1>}>
        <LoadedTodos />
      </Suspense>
    </div>
  );
}

async function LoadedTodos() {
  await requireUser();
  // Vercel's servers run in UTC, so "today" comes from the visitor's time zone.
  const timeZone =
    (await headers()).get("x-vercel-ip-timezone") ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <>
      <TodoApp items={await listTodos()} today={dayOf(new Date(), timeZone)} timeZone={timeZone} />
      <Reminders publicKey={process.env.VAPID_PUBLIC_KEY} />
    </>
  );
}
