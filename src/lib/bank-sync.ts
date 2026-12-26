import { and, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { accounts, balances, connections, contributions, transactions } from "@/db/schema";
import { dayOf, homeTimeZone } from "@/lib/dates";
import { banks, hasTransactions } from "@/lib/money";
import { decrypt, plaid, PlaidError } from "@/lib/plaid";
import { recall } from "@/lib/transactions";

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
      const error = await readBank(row).then(async (found) => {
        if (found.transactionRows.length) await recall(found.transactionRows.map(({ name }) => name));
        await saveBank(row, found);
      }).then(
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

/** Plans paid from your pay. Other investing already shows up as money leaving your bank, so it would count twice. */
const fromPay = /401|403|457/;

async function readContributions(access_token: string, start_date: string, end_date: string, plans: string[]) {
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
    .filter((item) => item.subtype === "contribution" && plans.includes(item.account_id))
    .map((item) => ({
      id: item.investment_transaction_id,
      accountId: item.account_id,
      date: item.date,
      amount: item.type === "cash" ? -item.amount : item.amount, // Cash coming in is negative, but buying with it isn't.
    }));
}

type Connection = typeof connections.$inferSelect;

/** Everything new at one bank, as rows for our tables. Saves nothing. */
async function readBank(connection: Connection) {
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
  const plans = found.filter(({ subtype }) => fromPay.test(subtype ?? "")).map(({ account_id }) => account_id);
  const paidIn = banks[connection.institutionId].products.includes("investments")
    ? await readContributions(access_token, start, day, plans).catch((error) => {
        if (error instanceof PlaidError && error.code === "PRODUCT_NOT_READY") return []; // Just connected.
        throw error;
      })
    : [];
  const replaced = [...changed.values()].flatMap(({ transaction_id, pending_transaction_id: old }) =>
    old && removed.has(old) ? [{ old, id: transaction_id }] : [],
  );
  return { accountRows, transactionRows, removed: [...removed], replaced, cursor, day, start, paidIn };
}

/** All of it or none of it. */
async function saveBank(connection: Connection, found: Awaited<ReturnType<typeof readBank>>) {
  const { accountRows, transactionRows, removed, replaced, cursor, day, start, paidIn } = found;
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
    for (const { old, id } of replaced) {
      const [picked] = await tx
        .select({ choice: transactions.choice, paysBack: transactions.paysBack, nickname: transactions.nickname, tripId: transactions.tripId })
        .from(transactions)
        .where(eq(transactions.id, old));
      if (!picked) continue;
      await tx.update(transactions).set(picked).where(eq(transactions.id, id));
      await tx.update(transactions).set({ paysBack: id }).where(eq(transactions.paysBack, old));
    }
    if (removed.length) await tx.delete(transactions).where(inArray(transactions.id, removed));
    await tx.update(connections).set({ cursor: cursor ?? null }).where(eq(connections.id, connection.id));
  });
}
