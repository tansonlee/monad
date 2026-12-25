import { desc, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { journal } from "@/db/schema";
import { allAreas } from "@/lib/areas";

const day = z.iso.date();
/** `was` is what the page thinks is saved, so one left open elsewhere can't write over newer words. */
export const writing = z.object({ day, text: z.string().max(100_000), was: z.array(z.string()) });
export const rating = z.object({ day, area: z.enum(allAreas), score: z.int().min(1).max(5).nullable() });
export const ticking = z.object({ day, area: z.enum(allAreas), item: z.string().trim().min(1).max(60), on: z.boolean() });

export type Entry = Awaited<ReturnType<typeof listEntries>>[number];

/** Every day with something in it, newest first. */
export async function listEntries() {
  const rows = await db.select().from(journal).orderBy(desc(journal.day));
  return rows.filter(({ text, ratings, extra }) => text || Object.keys(ratings).length || Object.values(extra).some((list) => list?.length));
}

/** Returns false, without saving, if the text was changed somewhere else. */
export async function write({ day, text, was }: z.infer<typeof writing>) {
  const saved = await db
    .insert(journal)
    .values({ day, text })
    .onConflictDoUpdate({ target: journal.day, set: { text }, setWhere: inArray(journal.text, [...was, text]) })
    .returning({ day: journal.day });
  return saved.length > 0;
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
