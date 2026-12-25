import { syncBanks } from "@/lib/bank-sync";
import { hasBearer } from "@/lib/bearer";
import { dayOf, homeTimeZone as timeZone } from "@/lib/dates";
import { questions } from "@/lib/items";
import { notifyAll } from "@/lib/push";
import { listDue } from "@/lib/todos";
import { listItems } from "@/lib/transactions";

// Keep this in step with vercel.json.
const reminderHour = 20;

/** Called by Vercel each evening. Updates the banks, then says what's due and what needs sorting. */
export async function GET(request: Request) {
  if (!hasBearer(request, process.env.CRON_SECRET)) return new Response("Unauthorized", { status: 401 });

  const banks = await syncBanks().catch((error) => console.error("Updating the banks failed:", error)); // Todos still matter.
  const now = new Date();
  const [hour, minute] = now.toLocaleTimeString("en-GB", { timeZone }).split(":").map(Number);
  // A run delayed past midnight would remind you about the wrong day.
  if (hour < reminderHour) return Response.json({ banks, skipped: "too early or too late" });

  const today = dayOf(now, timeZone);
  const [due, items] = await Promise.all([listDue(today), listItems()]);
  const waiting = questions(items).length;
  const sent =
    due.length || waiting
      ? await notifyAll({
          title: [due.length && `${due.length} due`, waiting && `${waiting} to sort 🌰`].filter(Boolean).join(", "),
          // Nothing about what you spent, because lock screens are public.
          body: due.map((todo) => todo.title).join("\n").slice(0, 500) || "Tap to tidy up your spending.",
          tag: `evening-${today}`,
          url: due.length ? "/" : "/money/sort",
          badge: due.length,
          ttl: ((24 - hour) * 60 - minute) * 60, // Until midnight.
        })
      : 0;
  return Response.json({ banks, due: due.length, waiting, sent });
}
