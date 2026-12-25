import { hasBearer } from "@/lib/bearer";
import { dayOf, homeTimeZone as timeZone } from "@/lib/dates";
import { notifyAll } from "@/lib/push";
import { listDue } from "@/lib/todos";

// Keep this in step with vercel.json.
const reminderHour = 20;

/** Called by Vercel each evening. */
export async function GET(request: Request) {
  if (!hasBearer(request, process.env.CRON_SECRET)) return new Response("Unauthorized", { status: 401 });

  const now = new Date();
  const [hour, minute] = now.toLocaleTimeString("en-GB", { timeZone }).split(":").map(Number);
  // A run delayed past midnight would remind you about the wrong day.
  if (hour < reminderHour) return Response.json({ skipped: "too early or too late" });

  const today = dayOf(now, timeZone);
  const due = await listDue(today);
  const sent = due.length
    ? await notifyAll({
        title: due.length === 1 ? "Still due" : `${due.length} todos still due`,
        body: due.map((todo) => todo.title).join("\n").slice(0, 500),
        tag: `due-${today}`,
        url: "/",
        badge: due.length,
        ttl: ((24 - hour) * 60 - minute) * 60, // Until midnight.
      })
    : 0;
  return Response.json({ due: due.length, sent });
}
