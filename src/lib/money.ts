import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { accounts, balances, connections, contributions } from "@/db/schema";
import { decrypt, encrypt, plaid, PlaidError } from "@/lib/plaid";

/** The only banks that can be connected, by Plaid's id. Each can be connected once. */
export const banks: Record<string, { name: string; products: string[]; optional?: string[] }> = {
  ins_56: { name: "Chase", products: ["transactions"] },
  ins_54: { name: "Robinhood", products: ["transactions"], optional: ["investments"] },
  ins_10: { name: "Amex", products: ["transactions"] },
  ins_12: { name: "Fidelity", products: ["investments"] },
  ins_132083: { name: "Venmo", products: ["transactions"] },
};

export const hasTransactions = (institutionId: string) => banks[institutionId].products.includes("transactions");

/** A short name for where a transaction came from: "Checking", or "Amex" for a card. Banks' own names are long and loud. */
export const sourceOf = (institutionId: string, subtype: string | null) =>
  subtype === "checking" ? "Checking" : subtype === "savings" ? "Savings" : banks[institutionId].name;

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
