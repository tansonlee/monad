import { desc, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { accounts, rules, transactions } from "@/db/schema";
import { canBePaidBack, toItems, toSort } from "@/lib/items";
import { allCategories, type Category, ruleName } from "@/lib/sorting";

export const id = z.string().min(1);
export const category = z.enum(allCategories as [Category, ...Category[]]);

/** Every transaction, newest first, and the rules you made. toItems() works out what each one was. */
export async function listRows() {
  const [rows, allRules] = await Promise.all([
    db
      .select({
        id: transactions.id,
        accountId: transactions.accountId,
        account: accounts.name,
        accountType: accounts.type,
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
      })
      .from(transactions)
      .innerJoin(accounts, eq(transactions.accountId, accounts.id))
      .orderBy(desc(transactions.date), asc(transactions.id)),
    db.select().from(rules),
  ]);
  return { rows, rules: allRules };
}

export const listItems = async () => toItems(await listRows());

export async function sortItem(id: string, category: Category, always: boolean) {
  const [row] = await db
    .update(transactions)
    .set({ choice: category, paysBack: null })
    .where(eq(transactions.id, id))
    .returning({ name: transactions.name });
  if (!row || !always) return;
  await db
    .insert(rules)
    .values({ name: ruleName(row.name), category })
    .onConflictDoUpdate({ target: rules.name, set: { category } });
}

export async function payBack(id: string, purchaseId: string) {
  const items = await listItems();
  const payback = items.find((item) => item.id === id);
  const purchase = items.find((item) => item.id === purchaseId);
  if (!payback || payback.amount <= 0) throw new Error("Not a payback");
  if (!purchase || purchase.amount >= 0 || !canBePaidBack(purchase)) throw new Error("Not a purchase");
  await db.update(transactions).set({ choice: null, paysBack: purchaseId }).where(eq(transactions.id, id));
}

/** Forgets what you picked, so it goes back to the automatic answer. */
export async function resetItem(id: string, alsoRule: boolean) {
  const [row] = await db
    .update(transactions)
    .set({ choice: null, paysBack: null })
    .where(eq(transactions.id, id))
    .returning({ name: transactions.name });
  if (row && alsoRule) await db.update(rules).set({ category: null }).where(eq(rules.name, ruleName(row.name)));
}

/** Renames one transaction or, with `always`, everything from the same place. An empty name brings the old one back. */
export async function renameItem(id: string, to: string, always: boolean) {
  const nickname = to || null;
  const [row] = await db
    .update(transactions)
    .set({ nickname: always ? null : nickname })
    .where(eq(transactions.id, id))
    .returning({ name: transactions.name });
  if (!row || !always) return;
  await db
    .insert(rules)
    .values({ name: ruleName(row.name), nickname })
    .onConflictDoUpdate({ target: rules.name, set: { nickname } });
}

/** Accepts the guesses you were shown. */
export async function acceptGuesses(ids: string[]) {
  const shown = toSort(await listItems()).waiting.filter((item) => item.state === "guess" && ids.includes(item.id));
  await db.transaction(async (tx) => {
    for (const [choice, items] of Map.groupBy(shown, (item) => item.category)) {
      await tx.update(transactions).set({ choice }).where(inArray(transactions.id, items.map((item) => item.id)));
    }
  });
}
