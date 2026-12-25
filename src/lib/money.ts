import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { accounts, balances, connections, contributions, transactions } from "@/db/schema";
import { dayOf, homeTimeZone } from "@/lib/dates";
import { decrypt, encrypt, plaid, PlaidError } from "@/lib/plaid";

/** The only banks that can be connected, by Plaid's id. Each can be connected once. */
const banks: Record<string, { name: string; products: string[]; optional?: string[] }> = {
  ins_56: { name: "Chase", products: ["transactions"] },
  ins_54: { name: "Robinhood", products: ["transactions"], optional: ["investments"] },
  ins_10: { name: "American Express", products: ["transactions"] },
  ins_12: { name: "Fidelity", products: ["investments"] },
  ins_132083: { name: "Venmo", products: ["transactions"] },
};

const hasTransactions = (institutionId: string) => banks[institutionId].products.includes("transactions");

export type Bank = Awaited<ReturnType<typeof listBanks>>[number];

/** Every allowed bank, with its accounts if it's connected. Never includes the access token. */
export async function listBanks() {
  const [connected, all] = await Promise.all([
    db
      .select({
        id: connections.id,
        institutionId: connections.institutionId,
        ready: sql<boolean>`${connections.accessToken} is not null`,
        error: connections.error,
        syncedAt: connections.syncedAt,
      })
      .from(connections),
    db.select().from(accounts).orderBy(asc(accounts.name)),
  ]);
  return Object.entries(banks).map(([institutionId, { name }]) => {
    const connection = connected.find((row) => row.institutionId === institutionId);
    return {
      institutionId,
      name,
      connection,
      accounts: all.filter((account) => account.connectionId === connection?.id),
    };
  });
}

const retirement = /ira|roth|401|403|457|keogh|pension|retirement|thrift/;

/** Net worth in a few parts that always add up to it. */
export function netWorthParts<T extends Pick<typeof accounts.$inferSelect, "type" | "subtype">>(all: T[]) {
  const parts = new Map(["💵 Cash", "📈 Invested", "🌴 Retirement", "📦 Other", "💳 Owed"].map((name) => [name, [] as T[]]));
  for (const account of all) {
    const { type, subtype } = account;
    const name =
      type === "credit" || type === "loan"
        ? "💳 Owed"
        : type === "depository"
          ? "💵 Cash"
          : retirement.test(subtype ?? "")
            ? "🌴 Retirement"
            : type === "investment" || type === "brokerage"
              ? "📈 Invested"
              : "📦 Other";
    parts.get(name)!.push(account);
  }
  return [...parts].filter(([, some]) => some.length > 0);
}

/** Net worth at the end of each day. An account that wasn't read one day keeps its last balance. */
export async function netWorthByDay() {
  const rows = await db.select().from(balances).orderBy(asc(balances.day));
  const latest = new Map<string, number>();
  const days = new Map<string, number>();
  for (const { accountId, day, balance } of rows) {
    latest.set(accountId, balance);
    days.set(day, [...latest.values()].reduce((sum, value) => sum + value, 0));
  }
  return [...days].map(([day, total]) => ({ day, total }));
}

export type Contribution = Awaited<ReturnType<typeof listContributions>>[number];

/** 401k contributions, newest first. */
export const listContributions = () =>
  db
    .select({
      id: contributions.id,
      account: accounts.name,
      date: contributions.date,
      amount: contributions.amount,
    })
    .from(contributions)
    .innerJoin(accounts, eq(contributions.accountId, accounts.id))
    .orderBy(desc(contributions.date), asc(contributions.id));

const findConnection = (institutionId: string) =>
  db.query.connections.findFirst({ where: eq(connections.institutionId, institutionId) });

/** Starts Plaid's window: for a new bank, or to repair one without using another connection. */
export async function createLinkToken(institutionId: string) {
  const bank = banks[institutionId];
  if (!bank) throw new Error("Not an allowed bank");
  const connection = await findConnection(institutionId);
  if (connection && !connection.accessToken) throw new Error("This bank’s connection never finished");
  const { link_token } = await plaid<{ link_token: string }>("/link/token/create", {
    client_name: "Monad",
    language: "en",
    country_codes: ["US"],
    user: { client_user_id: "owner" },
    ...(connection?.accessToken
      ? { access_token: decrypt(connection.accessToken), update: { account_selection_enabled: true } }
      : {
          products: bank.products,
          required_if_supported_products: bank.optional,
          // The most Plaid allows. It can't be changed after connecting.
          transactions: hasTransactions(institutionId) ? { days_requested: 730 } : undefined,
        }),
  });
  return { token: link_token, repairing: Boolean(connection) };
}

/** Swaps Plaid's code for a token. If the reply is lost, asking again with the same code gives the same connection. */
async function exchange(publicToken: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await plaid<{ access_token: string; item_id: string }>("/item/public_token/exchange", {
        public_token: publicToken,
      });
    } catch (error) {
      if (error instanceof PlaidError && attempt > 1) throw new Error(`Refused after a lost reply: ${error.code}`);
      if (error instanceof PlaidError || attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
}

/**
 * Uses up one Plaid connection, for good. The row is saved first, so a bank can't be connected twice, even by two
 * requests at once. Returns what went wrong, if anything.
 */
export async function connectBank(institutionId: string, publicToken: string) {
  if (!banks[institutionId]) return "That isn’t one of your banks, so it wasn’t connected.";
  encrypt("test"); // Fails here, before the connection is used, if the key is missing.

  const [row] = await db.insert(connections).values({ institutionId }).onConflictDoNothing().returning();
  if (!row) return "This bank is already connected, so no connection was used.";

  let accessToken: string, itemId: string;
  try {
    const item = await exchange(publicToken);
    accessToken = encrypt(item.access_token);
    itemId = item.item_id;
  } catch (error) {
    // If the outcome is unknown, the row stays, which blocks another try.
    if (!(error instanceof PlaidError)) throw error;
    await db.delete(connections).where(and(eq(connections.id, row.id), isNull(connections.accessToken)));
    return `Plaid refused (${error.code}), so no connection was used.`;
  }

  for (let attempt = 1; ; attempt++) {
    try {
      await db.update(connections).set({ accessToken, itemId }).where(eq(connections.id, row.id));
      return;
    } catch (error) {
      if (attempt < 5) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 500));
        continue;
      }
      // Encrypted, so it's safe to log, and it can be restored from there.
      console.error(`Couldn’t save connection ${row.id} (${itemId}). Encrypted token: ${accessToken}`);
      throw error;
    }
  }
}

type PlaidAccount = {
  account_id: string;
  name: string;
  mask: string | null;
  type: string;
  subtype: string | null;
  balances: { current: number | null };
};

type PlaidTransaction = {
  transaction_id: string;
  account_id: string;
  date: string;
  authorized_date: string | null;
  amount: number;
  name: string;
  merchant_name: string | null;
  original_description?: string | null;
  personal_finance_category: { detailed: string; confidence_level: string } | null;
  pending: boolean;
  pending_transaction_id: string | null;
};

type SyncPage = {
  added: PlaidTransaction[];
  modified: PlaidTransaction[];
  removed: { transaction_id: string }[];
  next_cursor: string;
  has_more: boolean;
};

/** Reads the latest from every connected bank. One bank failing doesn't stop the others. */
export async function syncBanks() {
  const rows = await db.select().from(connections).where(isNotNull(connections.accessToken));
  const errors = await Promise.all(
    rows.map(async (row) => {
      const error = await syncBank(row).then(
        () => null,
        (error) => {
          console.error(`Syncing ${banks[row.institutionId]?.name} failed:`, error);
          return error instanceof PlaidError ? error.code : "FAILED";
        },
      );
      await db
        .update(connections)
        .set({ error, syncedAt: new Date() })
        .where(eq(connections.id, row.id));
      return error;
    }),
  );
  return { synced: errors.filter((error) => !error).length, failed: errors.filter(Boolean).length };
}

type PlaidInvestment = {
  investment_transaction_id: string;
  account_id: string;
  date: string;
  amount: number;
  type: string;
  subtype: string | null;
};

/** What was paid into a retirement plan. Other investing already shows up as money leaving your bank. */
async function readContributions(access_token: string, start_date: string, end_date: string) {
  const all: PlaidInvestment[] = [];
  for (let more = true; more; ) {
    const page = await plaid<{ investment_transactions: PlaidInvestment[]; total_investment_transactions: number }>(
      "/investments/transactions/get",
      { access_token, start_date, end_date, options: { count: 500, offset: all.length } },
    );
    all.push(...page.investment_transactions);
    more = page.investment_transactions.length > 0 && all.length < page.total_investment_transactions;
  }
  return all
    .filter((item) => item.subtype === "contribution")
    .map((item) => ({
      id: item.investment_transaction_id,
      accountId: item.account_id,
      date: item.date,
      amount: item.type === "cash" ? -item.amount : item.amount, // Cash coming in is negative, but buying with it isn't.
    }));
}

async function syncBank(connection: typeof connections.$inferSelect) {
  const access_token = decrypt(connection.accessToken!);
  const { accounts: found } = await plaid<{ accounts: PlaidAccount[] }>("/accounts/get", { access_token });

  // Read every page before saving, so a failure part-way just starts again from the saved cursor.
  let cursor = connection.cursor ?? undefined;
  const changed = new Map<string, PlaidTransaction>();
  const removed = new Set<string>();
  // Asking for transactions adds that product to a connection, so skip banks that don't need it.
  for (let more = hasTransactions(connection.institutionId); more; ) {
    const page = await plaid<SyncPage>("/transactions/sync", {
      access_token,
      cursor,
      count: 500,
      options: { include_original_description: true },
    });
    for (const item of [...page.added, ...page.modified]) changed.set(item.transaction_id, item);
    for (const item of page.removed) {
      changed.delete(item.transaction_id);
      removed.add(item.transaction_id);
    }
    cursor = page.next_cursor || undefined; // Empty until Plaid has the first transactions ready.
    more = page.has_more;
  }

  const accountRows = found
    .filter((account) => account.balances.current !== null)
    .map((account) => ({
      id: account.account_id,
      connectionId: connection.id,
      name: account.name,
      mask: account.mask,
      type: account.type,
      subtype: account.subtype,
      balance: ["credit", "loan"].includes(account.type) ? -account.balances.current! : account.balances.current!,
    }));
  const transactionRows = [...changed.values()].map((item) => ({
    id: item.transaction_id,
    accountId: item.account_id,
    date: item.authorized_date ?? item.date, // The day you paid, not the day it cleared.
    amount: -item.amount, // Plaid counts money going out as positive.
    name: item.merchant_name ?? item.name,
    description: item.original_description ?? item.name,
    category: item.personal_finance_category?.detailed,
    confidence: item.personal_finance_category?.confidence_level,
    pending: item.pending,
  }));
  const day = dayOf(new Date(), homeTimeZone);
  const start = dayOf(new Date(Date.now() - 729 * 86_400_000), homeTimeZone); // Plaid goes back two years.
  const paidIn = banks[connection.institutionId].products.includes("investments")
    ? await readContributions(access_token, start, day).catch((error) => {
        if (error instanceof PlaidError && error.code === "PRODUCT_NOT_READY") return []; // Just connected.
        throw error;
      })
    : [];

  await db.transaction(async (tx) => {
    if (accountRows.length) {
      await tx
        .insert(accounts)
        .values(accountRows)
        .onConflictDoUpdate({
          target: accounts.id,
          set: {
            name: sql`excluded.name`,
            mask: sql`excluded.mask`,
            subtype: sql`excluded.subtype`,
            balance: sql`excluded.balance`,
          },
        });
      await tx
        .insert(balances)
        .values(accountRows.map(({ id, balance }) => ({ accountId: id, day, balance })))
        .onConflictDoUpdate({ target: [balances.accountId, balances.day], set: { balance: sql`excluded.balance` } });
    }
    for (let start = 0; start < transactionRows.length; start += 500) {
      await tx
        .insert(transactions)
        .values(transactionRows.slice(start, start + 500))
        .onConflictDoUpdate({
          target: transactions.id,
          set: {
            date: sql`excluded.date`,
            amount: sql`excluded.amount`,
            name: sql`excluded.name`,
            description: sql`excluded.description`,
            category: sql`excluded.category`,
            confidence: sql`excluded.confidence`,
            pending: sql`excluded.pending`,
          },
        });
    }
    if (paidIn.length) {
      // Replaced as a whole, so corrections come through. Anything older than Plaid's two years stays.
      const ids = [...new Set(paidIn.map((item) => item.accountId))];
      await tx.delete(contributions).where(and(inArray(contributions.accountId, ids), gte(contributions.date, start)));
      await tx.insert(contributions).values(paidIn);
    }
    // A pending transaction is replaced by a new one when it clears, so hand over what you picked.
    for (const { transaction_id, pending_transaction_id: old } of changed.values()) {
      if (!old || !removed.has(old)) continue;
      const [picked] = await tx
        .select({ choice: transactions.choice, paysBack: transactions.paysBack, nickname: transactions.nickname })
        .from(transactions)
        .where(eq(transactions.id, old));
      if (!picked) continue;
      await tx.update(transactions).set(picked).where(eq(transactions.id, transaction_id));
      await tx.update(transactions).set({ paysBack: transaction_id }).where(eq(transactions.paysBack, old));
    }
    if (removed.size) await tx.delete(transactions).where(inArray(transactions.id, [...removed]));
    await tx.update(connections).set({ cursor: cursor ?? null }).where(eq(connections.id, connection.id));
  });
}
