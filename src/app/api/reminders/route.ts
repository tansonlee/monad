import { syncBanks } from "@/lib/bank-sync";
import { hasBearer } from "@/lib/bearer";
import { questions } from "@/lib/items";
import { notifyAll } from "@/lib/push";
import { dueReminder, markReminded } from "@/lib/reminders";
import { listDue } from "@/lib/todos";
import { listItems } from "@/lib/transactions";

/** Called by Vercel every half hour. Once a day, at the time you picked, it updates the banks and says what needs you. */
export async function GET(request: Request) {
  if (!hasBearer(request, process.env.CRON_SECRET)) return new Response("Unauthorized", { status: 401 });

  const now = await dueReminder();
  if (!now) return Response.json({ skipped: "not now" });
  const { day: today, time } = now;

  const banks = await syncBanks().catch((error) => console.error("Updating the banks failed:", error)); // Todos still matter.
  const [due, items] = await Promise.all([listDue(today), listItems()]);
  const waiting = questions(items).length;
  await markReminded(today);
  const [hour, minute] = time.split(":").map(Number);
  const sent =
    due.length || waiting
      ? await notifyAll({
          title: [due.length && `${due.length} due`, waiting && `${waiting} to sort 🌰`].filter(Boolean).join(", "),
          // Nothing about what you spent, because lock screens are public.
          body: due.map((todo) => todo.title).join("\n").slice(0, 500) || "Tap to tidy up your spending.",
          tag: `reminder-${today}`,
          url: due.length ? "/" : "/money/sort",
          badge: due.length,
          ttl: ((24 - hour) * 60 - minute) * 60, // Until midnight.
        })
      : 0;
  return Response.json({ banks, due: due.length, waiting, sent });
}
