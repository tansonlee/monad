import { getUser } from "@/lib/auth";
import { write, writing } from "@/lib/journal";

/** A route instead of an action, because actions wait in line: one stuck on a bad connection would block the rest. */
export async function PUT(request: Request) {
  if (!(await getUser(request.headers))) return new Response("Unauthorized", { status: 401 });
  const { success, data } = writing.safeParse(await request.json().catch(() => null));
  if (!success) return new Response("Bad request", { status: 400 });
  return Response.json({ saved: await write(data) });
}
