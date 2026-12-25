import { searcher } from "@/lib/search";
import { allCategories, type Category, cleanName, isSpending, kindOf, ruleName, sortAll } from "@/lib/sorting";
import type { listRows } from "@/lib/transactions";

// Everything worked out from transactions. No database here, so it runs in the browser too, even offline.

/** Sorting begins here, so it doesn't start with a backlog. */
const sortFrom = "2026-11-01";

export type Item = ReturnType<typeof toItems>[number];

/** Every transaction, newest first, with what it was. */
export function toItems({ rows, rules }: Awaited<ReturnType<typeof listRows>>) {
  const always = new Map(rules.map((rule) => [rule.name, rule]));
  const sorted = sortAll(
    rows,
    new Map(rules.flatMap(({ name, category }) => (category ? [[name, category as Category]] : []))),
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

export const canBePaidBack = (item: Item) => isSpending(item.category) || item.state === "unsorted";

/**
 * Purchases a payback could be for: 90 days before it to a week after, as cards can date them late. The same amount
 * comes first, then the newest.
 */
export function findPurchases(items: Item[], payback: Item, search: string) {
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
