import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { accounts, connections, rules, transactions, trips } from "@/db/schema";
import { canBePaidBack, remember, toItems } from "@/lib/items";
import { sourceOf } from "@/lib/money";
import { allCategories, type Category, ruleName } from "@/lib/sorting";

export const id = z.string().min(1);
export const category = z.enum(allCategories as [Category, ...Category[]]);

/** Every transaction, newest first, what you said about each place, and your trips. toItems() works out what each one was. */
export async function listRows() {
  const [rows, allRules, allTrips] = await Promise.all([
    db
      .select({
        id: transactions.id,
        accountId: transactions.accountId,
        accountName: accounts.name,
        accountType: accounts.type,
        subtype: accounts.subtype,
        institutionId: connections.institutionId,
        date: transactions.date,
        amount: transactions.amount,
        name: transactions.name,
        description: transactions.description,
        category: transactions.category,
        confidence: transactions.confidence,
        pending: transactions.pending,
        choice: transactions.choice,
        paysBack: transactions.paysBack,
        nickname: transactions.nickname,
        tripId: transactions.tripId,
      })
      .from(transactions)
      .innerJoin(accounts, eq(transactions.accountId, accounts.id))
      .innerJoin(connections, eq(accounts.connectionId, connections.id))
      .orderBy(desc(transactions.date), asc(transactions.id)),
    db.select({ name: rules.name, category: rules.category }).from(rules),
    db.select().from(trips).orderBy(desc(trips.start), asc(trips.id)),
  ]);
  return {
    rows: rows.map(({ institutionId, subtype, ...row }) => ({ ...row, account: sourceOf(institutionId, subtype) })),
    rules: allRules,
    trips: allTrips,
  };
}

export const listItems = async () => toItems(await listRows());

const choice = category.nullable();
/** What an answer changes. It says exactly what to store, so sending it twice is the same as once, and undoing is one too. */
export const answered = z.object({
  row: z.object({ id, choice, paysBack: id.nullable() }).optional(),
  /** Only changes the ones that are still as they were, in case another device got there first. */
  keep: z.array(z.object({ ids: z.array(id), from: choice, to: choice })).optional(),
  /** What new visits to a place are. Null if they should ask, and left out to forget the place. */
  rule: z.object({ name: z.string().min(1), category: choice.optional() }).optional(),
});

export const saveAnswer = ({ row, keep = [], rule }: z.infer<typeof answered>) =>
  db.transaction(async (tx) => {
    if (row) await tx.update(transactions).set({ choice: row.choice, paysBack: row.paysBack }).where(eq(transactions.id, row.id));
    for (const { ids, from, to } of keep) {
      const same = from ? eq(transactions.choice, from) : isNull(transactions.choice);
      await tx.update(transactions).set({ choice: to }).where(and(inArray(transactions.id, ids), same, isNull(transactions.paysBack)));
    }
    if (!rule) return;
    const { name, category } = rule;
    if (category === undefined) await tx.delete(rules).where(eq(rules.name, name));
    else await tx.insert(rules).values({ name, category }).onConflictDoUpdate({ target: rules.name, set: { category } });
  });

/** Before new visits arrive, remembers what you last picked for their places, if you did that before Monad kept it. */
export async function recall(names: string[]) {
  const data = await listRows();
  const items = toItems(data);
  for (const place of new Set(names.map(ruleName))) {
    const { lastPick, person } = items.find((item) => item.place === place) ?? {};
    if (!lastPick || person || data.rules.some(({ name }) => name === place)) continue;
    await saveAnswer(remember(items, data.rules, place, lastPick));
  }
}

export async function payBack(id: string, purchaseId: string) {
  const data = await listRows();
  if (data.rows.some((row) => row.id === id && row.paysBack === purchaseId)) return; // Sent twice.
  const items = toItems(data);
  const payback = items.find((item) => item.id === id);
  const purchase = items.find((item) => item.id === purchaseId);
  if (!payback || payback.amount <= 0) throw new Error("Not a payback");
  if (!purchase || purchase.amount >= 0 || !canBePaidBack(purchase)) throw new Error("Not a purchase");
  await db.update(transactions).set({ choice: null, paysBack: purchaseId }).where(eq(transactions.id, id));
}

/** An empty name brings the old one back. */
export async function renameItem(id: string, to: string) {
  await db.update(transactions).set({ nickname: to || null }).where(eq(transactions.id, id));
}
