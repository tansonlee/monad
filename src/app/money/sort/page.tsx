import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { dayOf, homeTimeZone } from "@/lib/dates";
import { listItems, toSort } from "@/lib/transactions";
import { Reminders } from "../../todos/reminders";
import { Shell } from "../shell";
import { Sorter } from "./sorter";

export default function Sort() {
  return (
    <Suspense fallback={<Shell at="/money/sort" />}>
      <Loaded />
    </Suspense>
  );
}

async function Loaded() {
  await requireUser();
  const { waiting, done } = toSort(await listItems());
  return (
    <Shell at="/money/sort" waiting={waiting.length}>
      <Sorter items={waiting} done={done} today={dayOf(new Date(), homeTimeZone)} />
      <Reminders publicKey={process.env.VAPID_PUBLIC_KEY} />
    </Shell>
  );
}
