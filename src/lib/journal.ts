import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { journal } from "@/db/schema";
import { allAreas } from "@/lib/areas";
import { isWritten, merge } from "@/lib/changes";

const day = z.iso.date();
/** `was` is what the words were before this change, so it can be made to newer ones too. */
export const writing = z.object({ day, text: z.string().max(1_000_000), was: z.string() });
export const rating = z.object({ day, area: z.enum(allAreas), score: z.int().min(1).max(5).nullable() });
export const ticking = z.object({ day, area: z.enum(allAreas), item: z.string().trim().min(1).max(60), on: z.boolean() });

/** Every day with something in it, newest first. */
export async function listEntries() {
  const rows = await db.select().from(journal).orderBy(desc(journal.day));
  return rows.filter(isWritten);
}

/** Keeps words from another device too. See merge(). */
export async function write({ day, text, was }: z.infer<typeof writing>) {
  await db.transaction(async (tx) => {
    await tx.insert(journal).values({ day }).onConflictDoNothing();
    const [now] = await tx.select({ text: journal.text }).from(journal).where(eq(journal.day, day)).for("update"); // One at a time.
    await tx.update(journal).set({ text: merge(now.text, was, text) }).where(eq(journal.day, day));
  });
}

/** Sets one rating, or clears it with null. */
export async function rate({ day, area, score }: z.infer<typeof rating>) {
  const change = JSON.stringify({ [area]: score });
  await db
    .insert(journal)
    .values({ day, ratings: score ? { [area]: score } : {} })
    .onConflictDoUpdate({
      target: journal.day,
      set: { ratings: sql`jsonb_strip_nulls(${journal.ratings} || ${change}::jsonb)` },
    });
}

/** Adds something to an area's list, or takes it off. */
export async function tick({ day, area, item, on }: z.infer<typeof ticking>) {
  const others = sql`coalesce(${journal.extra} -> ${area}::text, '[]') - ${item}::text`;
  const list = on ? sql`(${others}) || ${JSON.stringify([item])}::jsonb` : others;
  await db
    .insert(journal)
    .values({ day, extra: on ? { [area]: [item] } : {} })
    .onConflictDoUpdate({ target: journal.day, set: { extra: sql`${journal.extra} || jsonb_build_object(${area}::text, ${list})` } });
}
