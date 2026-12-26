import { shiftDay } from "@/lib/dates";
import { searcher } from "@/lib/search";
import { allCategories, type Category, cleanName, isPerson, isSpending, kindOf, ruleName, sortAll } from "@/lib/sorting";
import type { NewChange } from "@/lib/sync";
import type { listRows } from "@/lib/transactions";

// Everything worked out from transactions. No database here, so it runs in the browser too, even offline.

/** Sorting begins here, so it doesn't start with a backlog. */
const sortFrom = "2026-11-01";

type Rows = Awaited<ReturnType<typeof listRows>>;
type Stored = Pick<Rows, "rows" | "rules"> & Partial<Rows>; // A copy from before there were trips has none.
export type Item = ReturnType<typeof toItems>[number];

/** Every transaction, newest first, with what it was. */
export function toItems({ rows, rules, trips = [] }: Stored) {
  const sorted = sortAll(
    // A row's category is Plaid's. From here on, category is what it really was.
    rows.map(({ category: plaidCategory, ...row }) => ({ ...row, plaidCategory })),
    new Map(rules.flatMap(({ name, category }) => (category ? [[name, category as Category]] : []))),
  );
  // A payback goes wherever its purchase went.
  const tripIds = new Map(rows.map((row) => [row.id, row.tripId]));
  const names = new Map(rows.map((row) => [row.id, row.nickname ?? cleanName(row.name)]));
  // Both go oldest to newest. The newest pick stays, and so does the first visit.
  const lastPicks = new Map(rows.toReversed().flatMap((row) => (row.choice ? [[ruleName(row.name), row.choice as Category]] : [])));
  const firsts = new Map(rows.map((row) => [ruleName(row.name), row.id]));
  return sorted.map(({ id, account, accountName, date, amount, name, description, pending, plaidCategory, category, state, countsOn, move, toPerson, choice, paysBack }) => ({
    id,
    account,
    accountName,
    date,
    amount,
    name: names.get(id)!,
    bankName: cleanName(name),
    place: ruleName(name),
    person: isPerson({ name }),
    first: firsts.get(ruleName(name)) === id,
    description,
    kind: plaidCategory && kindOf(plaidCategory),
    pending,
    category,
    state,
    countsOn,
    move,
    toPerson,
    choice,
    lastPick: lastPicks.get(ruleName(name)),
    paysBack: paysBack && names.get(paysBack),
    trip: trips.find((trip) => trip.id === tripIds.get(paysBack ?? id)),
  }));
}

/** Pending ones can still change, so they wait. A linked payback follows its purchase, so only the purchase asks. */
export const isWaiting = ({ state, date, pending, paysBack }: Item) =>
  (state === "unsorted" || state === "guess") && date >= sortFrom && !pending && !paysBack;

/** What needs you: people first, as you forget those soonest. Visits to one place that are waiting are one question. */
export function questions(items: Item[]) {
  const asked = new Set<string>();
  const rank = (item: Item) => (item.person ? 0 : item.state === "unsorted" ? 1 : 2);
  return items
    .filter((item) => isWaiting(item) && (item.person || (!asked.has(item.place) && asked.add(item.place))))
    .sort((a, b) => rank(a) - rank(b));
}

type Answer = Extract<NewChange, { type: "answer" }>;

/** Saves what these are now, so nothing about their place can change them later. */
export const keepAs = (items: Item[]): Answer["keep"] =>
  [...Map.groupBy(items, (item) => item.category)].map(([to, some]) => ({ ids: some.map(({ id }) => id), from: null, to }));

/** Makes a place's waiting and new visits this category. The ones already sorted are kept as they are, except one. */
export function remember(items: Item[], rules: Stored["rules"], place: string, category: Category | null, except?: string) {
  const rule = rules.find(({ name }) => name === place);
  if (rule && rule.category === category) return {};
  const sorted = items.filter(
    (item) => item.place === place && item.id !== except && item.category && !item.choice && !item.paysBack && !item.pending && !isWaiting(item),
  );
  return { keep: (rule?.category ?? null) === category ? [] : keepAs(sorted), rule: { name: place, category } };
}

/** What picking a category does: it covers this one, and its place from now on. People are never remembered. */
export function answer(data: Stored, item: Item, category: Category, onlyThis = false): Answer {
  const row = { id: item.id, choice: category, paysBack: null };
  if (item.person) return { type: "answer", row };
  const rule = data.rules.find(({ name }) => name === item.place);
  const now = onlyThis ? (rule ? (rule.category as Category | null) : (item.lastPick ?? null)) : category;
  return { type: "answer", row, ...remember(toItems(data), data.rules, item.place, now, item.id) };
}

/** Puts back everything an answer or a payback touches, as it is in `data`. */
export function undo({ rows, rules }: Stored, id: string, { keep, rule }: Partial<Answer> = {}): Answer {
  const { choice, paysBack } = rows.find((row) => row.id === id)!;
  return {
    type: "answer",
    row: { id, choice: choice as Category | null, paysBack },
    keep: keep?.map(({ ids, from, to }) => ({ ids, from: to, to: from })),
    rule: rule && { name: rule.name, category: rules.find(({ name }) => name === rule.name)?.category as Category | null | undefined },
  };
}

/** Adds up in whole cents, so it's exact. */
const total = (some: Item[]) => some.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100;
/** What these cost, after refunds and paybacks. */
export const costOf = (some: Item[]) => 0 - total(some);

export type Month = ReturnType<typeof summarise>;

/**
 * One month (YYYY-MM) or year (YYYY), after refunds and paybacks. Rent is kept apart from spending. What you paid people
 * counts even before it's sorted.
 */
export function summarise(items: Item[], month: string) {
  const inMonth = items.filter(({ countsOn }) => countsOn.startsWith(month));
  const of = (category: Category) => inMonth.filter((item) => item.category === category);
  const unsorted = inMonth.filter((item) => item.state === "unsorted");
  const toPeople = unsorted.filter((item) => item.toPerson);
  const spending = allCategories
    .filter((category) => isSpending(category) && category !== "Rent")
    .map((category) => ({ category, spent: costOf(of(category)) }))
    .filter((row) => row.spent !== 0)
    .sort((a, b) => b.spent - a.spent);
  return {
    month,
    spending,
    spent: costOf([...inMonth.filter((item) => isSpending(item.category) && item.category !== "Rent"), ...toPeople]),
    rent: costOf(of("Rent")),
    income: total(of("Income")),
    invested: costOf(inMonth.filter((item) => item.move === "invested")),
    elsewhere: costOf(inMonth.filter((item) => item.move === "elsewhere")),
    unsorted: unsorted.length,
    toPeople: costOf(toPeople),
    unsortedIn: total(unsorted.filter((item) => item.amount > 0)),
    unsortedOut: costOf(unsorted.filter((item) => item.amount < 0)),
  };
}

export const shiftMonth = (month: string, by: number) => {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + by)).toISOString().slice(0, 7);
};

/** Every month there is, up to this one. Newest first, like `items`. */
export function allMonths(items: Item[], thisMonth: string) {
  const first = items.at(-1)?.date.slice(0, 7) ?? thisMonth;
  const months = [];
  for (let month = thisMonth; month >= first; month = shiftMonth(month, -1)) months.push(summarise(items, month));
  return months;
}

export const canBePaidBack = (item: Item) => isSpending(item.category) || item.state === "unsorted";

/** How much of a purchase a payback is, if it splits cleanly: 1 for all of it, up to 4 for a quarter. */
export function shareOf(purchase: Item, payback: Item) {
  const parts = -purchase.amount / payback.amount;
  const share = Math.round(parts);
  return share >= 1 && share <= 4 && Math.abs(parts - share) < 0.02 ? share : undefined;
}

/**
 * Purchases a payback could be for: 90 days before it to a week after, as cards can date them late. The same amount
 * comes first, then things people share, clean splits, and the newest.
 */
export function findPurchases(items: Item[], payback: Item, search: string) {
  const [earliest, latest] = [shiftDay(payback.date, -90), shiftDay(payback.date, 7)];
  const matches = searcher(search);
  const rank = (item: Item) => {
    const share = shareOf(item, payback) ?? 5;
    const shared = item.toPerson || ["Eating out", "Fun", "Travel"].includes(item.category ?? "");
    return share === 1 ? 0 : share + (shared ? 0 : 10);
  };
  return items
    .filter(
      (item) =>
        item.amount < 0 &&
        canBePaidBack(item) &&
        !item.pending &&
        item.date <= latest &&
        item.date >= earliest &&
        // Without a search, leave out purchases too small to be the one.
        (search.trim() ? matches(item) : -item.amount >= payback.amount),
    )
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 12);
}
