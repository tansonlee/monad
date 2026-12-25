import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { dayOf, homeTimeZone } from "@/lib/dates";
import { listItems, toSort } from "@/lib/transactions";
import { Reminders } from "../../todos/reminders";
import styles from "../money.module.css";
import { Shell } from "../shell";
import { Sorter } from "./sorter";

export default function Sort() {
  return (
    <Suspense fallback={<Shell at="/money" />}>
      <Loaded />
    </Suspense>
  );
}

async function Loaded() {
  await requireUser();
  const { waiting, done } = toSort(await listItems());
  return (
    <Shell at="/money">
      <Sorter items={waiting} done={done} today={dayOf(new Date(), homeTimeZone)} />
      {waiting.length === 0 && (
        <p className={styles.quiet}>
          <Link href="/money">Back to your spending</Link>
        </p>
      )}
      <Reminders publicKey={process.env.VAPID_PUBLIC_KEY} />
    </Shell>
  );
}
