import { desc, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { accounts, rules, transactions } from "@/db/schema";
import { searcher } from "@/lib/search";
import { allCategories, type Category, cleanName, isSpending, kindOf, ruleName, sortAll } from "@/lib/sorting";

/** Sorting begins here, so it doesn't start with a backlog. */
const sortFrom = "2026-11-01";

export const id = z.string().min(1);
export const category = z.enum(allCategories as [Category, ...Category[]]);

export type Item = Awaited<ReturnType<typeof listItems>>[number];

/** Every transaction, newest first, with what it was. */
export async function listItems() {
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
  const always = new Map(allRules.map((rule) => [rule.name, rule]));
  const sorted = sortAll(
    rows,
    new Map(allRules.flatMap(({ name, category }) => (category ? [[name, category as Category]] : []))),
  );
  const kinds = new Map(rows.map((row) => [row.id, row.category && kindOf(row.category)]));
  const names = new Map(
    rows.map((row) => [row.id, row.nickname ?? always.get(ruleName(row.name))?.nickname ?? cleanName(row.name)]),
  );
  // What you last picked for the same name. Goes oldest to newest, so the newest stays.
  const lastPicks = new Map(rows.toReversed().flatMap((row) => (row.choice ? [[ruleName(row.name), row.choice]] : [])));
  return sorted.map(({ id, account, date, amount, name, nickname, description, pending, category, state, countsOn, move, rule, choice, paysBack }) => ({
    id,
    account,
    date,
    amount,
    name: names.get(id)!,
    bankName: cleanName(name),
    // The name you gave everything from here, unless this one has its own.
    renamedAll: !nickname && Boolean(always.get(ruleName(name))?.nickname),
    description,
    kind: kinds.get(id),
    pending,
    category,
    state,
    countsOn,
    move,
    rule,
    choice,
    lastPick: lastPicks.get(ruleName(name)),
    paysBack: paysBack && names.get(paysBack),
  }));
}

/** What needs you: first what isn't counted yet, then guesses. Pending ones can still change, so they come later. */
export function toSort(items: Item[]) {
  const recent = items.filter((item) => item.date >= sortFrom && !item.pending);
  return {
    // A linked payback follows its purchase, so only the purchase needs sorting.
    waiting: [...recent.filter((item) => item.state === "unsorted" && !item.paysBack), ...recent.filter((item) => item.state === "guess")],
    done: recent.filter((item) => item.choice || item.paysBack).length,
  };
}

export type Month = ReturnType<typeof summarise>;

/** One month (YYYY-MM) or year (YYYY), after refunds and paybacks. Rent is kept apart from spending. */
export function summarise(items: Item[], month: string) {
  const inMonth = items.filter(({ countsOn }) => countsOn.startsWith(month));
  // Whole cents, so the totals are exact.
  const total = (some: Item[]) => some.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100;
  const out = (some: Item[]) => 0 - total(some);
  const of = (category: Category) => inMonth.filter((item) => item.category === category);
  const unsorted = inMonth.filter((item) => item.state === "unsorted");
  const spending = allCategories
    .filter((category) => isSpending(category) && category !== "Rent")
    .map((category) => ({ category, spent: out(of(category)) }))
    .filter((row) => row.spent !== 0)
    .sort((a, b) => b.spent - a.spent);
  return {
    month,
    spending,
    spent: out(inMonth.filter((item) => isSpending(item.category) && item.category !== "Rent")),
    rent: out(of("Rent")),
    income: total(of("Income")),
    invested: out(inMonth.filter((item) => item.move === "invested")),
    elsewhere: out(inMonth.filter((item) => item.move === "elsewhere")),
    unsorted: unsorted.length,
    unsortedIn: total(unsorted.filter((item) => item.amount > 0)),
    unsortedOut: out(unsorted.filter((item) => item.amount < 0)),
  };
}

export const shiftMonth = (month: string, by: number) => {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + by)).toISOString().slice(0, 7);
};

/** The 12 months up to one, or as many as there are. `items` is newest first. */
export const yearTo = (month: string, items: Item[]) =>
  Array.from({ length: 12 }, (_, i) => shiftMonth(month, i - 11))
    .filter((value) => value >= items[items.length - 1]?.date.slice(0, 7))
    .map((value) => summarise(items, value));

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

const canBePaidBack = (item: Item) => isSpending(item.category) || item.state === "unsorted";

/**
 * Purchases a payback could be for: 90 days before it to a week after, as cards can date them late. The same amount
 * comes first, then the newest.
 */
export async function findPurchases(id: string, search: string) {
  const items = await listItems();
  const payback = items.find((item) => item.id === id);
  if (!payback) return [];
  const daysFrom = (days: number) => new Date(Date.parse(payback.date) + days * 86_400_000).toISOString().slice(0, 10);
  const [earliest, latest] = [daysFrom(-90), daysFrom(7)];
  const matches = searcher(search);
  const same = (item: Item) => Number(-item.amount === payback.amount);
  return items
    .filter(
      (item) =>
        item.amount < 0 &&
        canBePaidBack(item) &&
        item.date <= latest &&
        item.date >= earliest &&
        // Without a search, leave out purchases too small to be the one.
        (search.trim() ? matches(item) : -item.amount >= payback.amount),
    )
    .sort((a, b) => same(b) - same(a))
    .slice(0, 6);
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
