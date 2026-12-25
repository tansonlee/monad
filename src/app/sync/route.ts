import { getUser } from "@/lib/auth";
import { load, request as schema, save } from "@/lib/sync";

/** Saves a device's changes, in order, then sends back the latest. */
export async function POST(request: Request) {
  if (!(await getUser(request.headers))) return new Response("Unauthorized", { status: 401 });
  const { success, data } = schema.safeParse(await request.json().catch(() => null));
  if (!success) return new Response("Bad request", { status: 400 });

  let saved = 0;
  let failed = false;
  for (const change of data.changes) {
    try {
      await save(change);
      saved++;
    } catch (error) {
      console.error("A change couldn’t be saved:", error);
      failed = true;
      break; // The ones after it may depend on it.
    }
  }
  // If the database is down this fails too, so the device knows to keep everything and try later.
  return Response.json({ saved, failed, data: await load(data.parts) }, { headers: { "Cache-Control": "no-store" } });
}
