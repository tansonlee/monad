/** What a transaction can be. All but the last two count as spending. */
export const categories = {
  Rent: "🏠",
  Bills: "🧾",
  Subscriptions: "🔁",
  "Eating out": "🍜",
  "Quick bites": "🥐",
  Groceries: "🛒",
  Home: "🛋️",
  Transport: "🚇",
  Shopping: "🛍️",
  Travel: "✈️",
  Fun: "🎟️",
  Toys: "🧸",
  Other: "📦",
  Moved: "↔️",
  Income: "💵",
};

export type Category = keyof typeof categories;
export const allCategories = Object.keys(categories) as Category[];
export const isSpending = (category: Category | null) =>
  category !== null && category !== "Income" && category !== "Moved";

type Raw = {
  id: string;
  accountId: string;
  accountType: string;
  date: string;
  amount: number;
  name: string;
  plaidCategory: string | null;
  confidence: string | null;
  choice: string | null;
  paysBack: string | null;
};

/**
 * - `yours`: you picked it, or it follows what you said about the place.
 * - `sure`: matched, or Plaid is confident.
 * - `guess`: counts, but is worth a look.
 * - `unsorted`: only counts if you paid someone, until you say what it was.
 */
type State = "yours" | "sure" | "guess" | "unsorted";
/** For Moved: money that really left (or came back to) the accounts Monad follows. Card payments and matches don't. */
type Move = "invested" | "elsewhere" | null;
/** `toPerson`: what you paid someone, or were paid back for that. */
type Sorted = { category: Category | null; state: State; countsOn: string; move: Move; toPerson: boolean };

/** Drops reference numbers, so "Zelle payment to Sam 12345678" always reads the same. */
export const cleanName = (name: string) => name.replace(/\s+(?=\S{5,}(?:\s|$))\S*\d\S*/g, "").trim() || name;
export const ruleName = (name: string) => cleanName(name).toLowerCase();

// Plaid calls these restaurants.
const isDelivery = (item: Raw) => /^(uber eats|doordash|skip ?the ?dishes|fantuan|grubhub|seamless)/i.test(item.name);
export const isPerson = (item: { name: string }) => /\b(zelle|venmo)\b/i.test(item.name);
const isTransfer = (item: Raw) => /^(TRANSFER|LOAN_PAYMENTS)_/.test(item.plaidCategory ?? "");
/** Plaid's category in words, such as "Vending machines", without the broad group it starts with. */
export const kindOf = (category: string) => {
  const kind = category.replace(
    /^(INCOME|TRANSFER_(IN|OUT)|LOAN_(PAYMENTS|DISBURSEMENTS)|BANK_FEES|ENTERTAINMENT|FOOD_AND_DRINK|GENERAL_(MERCHANDISE|SERVICES)|HOME_IMPROVEMENT|MEDICAL|PERSONAL_CARE|GOVERNMENT_AND_NON_PROFIT|TRANSPORTATION|TRAVEL|RENT_AND_UTILITIES)_/,
    "",
  );
  return kind[0] + kind.slice(1).toLowerCase().replaceAll("_", " ");
};

const isInvesting = (item: Raw) => /^TRANSFER_(IN|OUT)_INVESTMENT/.test(item.plaidCategory ?? "");
const isCard = (item: Raw) => item.accountType === "credit";

// Plaid's categories, by how they start. The first match wins.
const fromPlaid: [string, Category][] = [
  ["RENT_AND_UTILITIES_RENT", "Rent"],
  ["RENT_AND_UTILITIES", "Bills"],
  ["GENERAL_SERVICES_INSURANCE", "Bills"],
  ["BANK_FEES", "Bills"],
  ["LOAN_PAYMENTS", "Bills"],
  ["FOOD_AND_DRINK_GROCERIES", "Groceries"],
  ["FOOD_AND_DRINK_COFFEE", "Quick bites"],
  ["FOOD_AND_DRINK_FAST_FOOD", "Quick bites"],
  ["FOOD_AND_DRINK_VENDING_MACHINES", "Quick bites"],
  ["FOOD_AND_DRINK_OTHER", "Quick bites"], // Mostly bakeries and desserts.
  ["FOOD_AND_DRINK", "Eating out"],
  ["TRANSPORTATION", "Transport"],
  ["GENERAL_MERCHANDISE_SUPERSTORES", "Home"],
  ["GENERAL_MERCHANDISE_OFFICE_SUPPLIES", "Home"],
  ["MEDICAL_PHARMACIES", "Home"],
  ["GENERAL_MERCHANDISE_ELECTRONICS", "Toys"],
  ["ENTERTAINMENT_VIDEO_GAMES", "Toys"],
  ["GENERAL_MERCHANDISE", "Shopping"],
  ["HOME_IMPROVEMENT", "Home"],
  ["ENTERTAINMENT_TV_AND_MOVIES", "Subscriptions"],
  ["ENTERTAINMENT_MUSIC_AND_AUDIO", "Subscriptions"],
  ["ENTERTAINMENT", "Fun"],
  ["TRAVEL", "Travel"],
  ["PERSONAL_CARE_GYMS", "Fun"],
  ["PERSONAL_CARE_HAIR", "Subscriptions"],
  ["PERSONAL_CARE", "Other"],
  ["MEDICAL", "Other"],
  ["INCOME", "Income"],
];

/** Money leaving one of your accounts and arriving in another within 5 days, such as a card payment. */
function findMoves(items: Raw[]) {
  const moves = new Set<string>();
  const arrivals = Map.groupBy(
    items.filter((item) => item.amount > 0 && isTransfer(item) && !isPerson(item)),
    (item) => Math.round(item.amount * 100),
  );
  const days = (a: Raw, b: Raw) => Math.abs(Date.parse(a.date) - Date.parse(b.date)) / 86_400_000;
  // Investment accounts have no transactions to match. Card payments go first, so nothing else takes their match.
  const isPayment = (item: Raw) => Number(item.plaidCategory?.startsWith("LOAN_PAYMENTS"));
  for (const out of items.filter((item) => !isInvesting(item)).sort((a, b) => isPayment(b) - isPayment(a))) {
    if (out.amount >= 0 || !isTransfer(out) || isPerson(out) || isCard(out)) continue; // Money out on a card is a purchase.
    const [match] = (arrivals.get(Math.round(-out.amount * 100)) ?? [])
      .filter((into) => into.accountId !== out.accountId && !moves.has(into.id) && days(out, into) <= 5)
      // Money arrives after it leaves, so an earlier arrival is more likely last week's. Cards can date one early, though.
      .sort((a, b) => Number(a.date < out.date) - Number(b.date < out.date) || days(out, a) - days(out, b));
    if (match) moves.add(out.id).add(match.id);
  }
  return moves;
}

function automatic(item: Raw): Pick<Sorted, "category" | "state"> {
  const plaid = item.plaidCategory ?? "";
  const confident = item.confidence === "HIGH" || item.confidence === "VERY_HIGH";
  const unsorted = { category: null, state: "unsorted" } as const;

  if (isPerson(item) && (isTransfer(item) || !confident)) return unsorted;
  if (isCard(item)) {
    if (item.amount > 0 && isTransfer(item)) return { category: "Moved", state: "guess" }; // Paying the card from elsewhere.
    // Plaid sometimes calls a purchase a transfer, or a statement credit income.
    if (isTransfer(item) || plaid.startsWith("INCOME")) return { category: "Other", state: "guess" };
  } else {
    if (/^TRANSFER_(IN|OUT)_(INVESTMENT|SAVINGS)/.test(plaid)) return { category: "Moved", state: "sure" };
    // Includes paying a card that isn't connected, whose purchases would otherwise go missing.
    if (/^(TRANSFER|LOAN_DISBURSEMENTS|LOAN_PAYMENTS_CREDIT_CARD)/.test(plaid)) return unsorted;
  }
  // A deposit without a clear label could be a paycheck, so don't let it lower your spending.
  if (!isCard(item) && item.amount > 0 && !plaid.startsWith("INCOME") && !confident) return unsorted;
  const category = isDelivery(item) ? "Quick bites" : fromPlaid.find(([start]) => plaid.startsWith(start))?.[1];
  if (category) return { category, state: confident ? "sure" : "guess" };
  return !isCard(item) && item.amount > 0 ? unsorted : { category: "Other", state: "guess" };
}

/** Works out what every transaction is. Your choices win, then matches, then your rules, then the automatic answer. */
export function sortAll<T extends Raw>(items: T[], rules: Map<string, Category>): (T & Sorted)[] {
  const moves = findMoves(items);
  const byId = new Map(
    items.map((item) => {
      const matched = moves.has(item.id);
      const rule = matched ? undefined : rules.get(ruleName(item.name));
      const category = (item.choice as Category | null) ?? rule;
      const sorted = category ? { category, state: "yours" as const } : matched
          ? { category: "Moved" as const, state: "sure" as const }
          : automatic(item);
      const move: Move =
        sorted.category !== "Moved" || matched || (isCard(item) && item.amount > 0)
          ? null
          : isInvesting(item)
            ? "invested"
            : "elsewhere";
      return [item.id, { ...item, ...sorted, move, countsOn: item.date, toPerson: isPerson(item) && item.amount < 0 }];
    }),
  );
  const cents = (amount: number) => Math.round(amount * 100);
  for (const [id, paybacks] of Map.groupBy(byId.values(), (item) => item.paysBack)) {
    const purchase = id && byId.get(id);
    if (!purchase) continue;
    // Paid back in full, so there's nothing left to sort.
    if (!purchase.category && paybacks.reduce((left, item) => left + cents(item.amount), cents(purchase.amount)) === 0) {
      Object.assign(purchase, { category: "Moved", state: "sure" });
    }
    // A payback takes its purchase's category and date, so it lowers the right month.
    const { category, move, date, toPerson } = purchase;
    for (const item of paybacks) {
      Object.assign(item, { category, move, state: category ? "yours" : "unsorted", countsOn: date, toPerson });
    }
  }
  return [...byId.values()];
}
