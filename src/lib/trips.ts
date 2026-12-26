import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { transactions, trips } from "@/db/schema";

const id = z.int32().positive();

export const trip = z
  .object({
    id,
    name: z.string().trim().min(1).max(100),
    countries: z.array(z.string().regex(/^[A-Z]{2}$/)).min(1),
    start: z.iso.date(),
    end: z.iso.date(),
  })
  .refine(({ start, end }) => start <= end, "It can’t end before it starts");

/** Adds a trip, or changes it if it's already here. */
export async function saveTrip({ id, ...values }: z.infer<typeof trip>) {
  await db.insert(trips).values({ id, ...values }).onConflictDoUpdate({ target: trips.id, set: values });
}

/** What you bought stays, but no longer belongs to a trip. */
export async function removeTrip(id: number) {
  await db.delete(trips).where(eq(trips.id, id));
}

export const packing = z.object({ id: z.string().min(1), tripId: id.nullable() });
/** Adds a transaction to a trip, or takes it off with null. If the trip has been deleted since, it's on none. */
export async function setTrip({ id, tripId }: z.infer<typeof packing>) {
  await db
    .update(transactions)
    .set({ tripId: tripId && sql`(select ${trips.id} from ${trips} where ${trips.id} = ${tripId})` })
    .where(eq(transactions.id, id));
}
