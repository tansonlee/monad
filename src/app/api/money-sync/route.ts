import { hasBearer } from "@/lib/bearer";
import { toSort } from "@/lib/items";
import { syncBanks } from "@/lib/money";
import { notifyAll } from "@/lib/push";
import { listItems } from "@/lib/transactions";

/** Called by Vercel each night. Updates the banks, then says if anything needs sorting. */
export async function GET(request: Request) {
  if (!hasBearer(request, process.env.CRON_SECRET)) return new Response("Unauthorized", { status: 401 });

  const result = await syncBanks();
  const waiting = toSort(await listItems()).waiting.length;
  const sent = waiting
    ? await notifyAll({
        title: `${waiting} to sort 🌰`,
        body: "Tap to tidy up today’s spending.", // No names or amounts, because lock screens are public.
        tag: "money",
        url: "/money/sort",
        ttl: 10 * 60 * 60, // Until morning.
      })
    : 0;
  return Response.json({ ...result, waiting, sent });
}
