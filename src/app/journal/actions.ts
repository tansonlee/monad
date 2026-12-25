"use server";

import { refresh } from "next/cache";
import type { z } from "zod";
import { requireUser } from "@/lib/auth";
import * as db from "@/lib/journal";

export async function rate(values: z.infer<typeof db.rating>) {
  await requireUser();
  await db.rate(db.rating.parse(values));
  refresh();
}

export async function tick(values: z.infer<typeof db.ticking>) {
  await requireUser();
  await db.tick(db.ticking.parse(values));
  refresh();
}
