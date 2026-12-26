import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { createSign, generateKeyPairSync, randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { after, mock } from "node:test";
import type { NewChange } from "@/lib/sync";

/*
 * Everything the tests need from the app. If the code moves, only this file should have to change.
 *
 * It can't reach real data: the database is a new, empty Postgres inside this process, every setting is made up, env
 * files are never read, and any request to the internet is refused unless it's faked below.
 */

const me = "me@example.com";
export const site = "http://localhost:3199";

// It's always the same afternoon, so a test can't start failing because of the day you run it.
mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-21T17:00:00Z") });
export const setClock = (time: string) => mock.timers.setTime(Date.parse(time));
/** For a test with a real browser, which has its own clock. */
export const useRealClock = () => mock.timers.reset();

const database = await PGlite.create();
for (const file of readdirSync("drizzle").filter((name) => name.endsWith(".sql")).sort()) {
  await database.exec(readFileSync(`drizzle/${file}`, "utf8"));
}
const server = new PGLiteSocketServer({ db: database, host: "127.0.0.1", port: 0, maxConnections: 20 });
await server.start();

/** Every setting the app knows, so a real one can't slip in from an env file. */
export const settings: Record<string, string> = {
  ...Object.fromEntries(
    [...readFileSync(".env.example", "utf8").matchAll(/^(\w+)=/gm)].map(([, name]) => [name, randomBytes(32).toString("base64")]),
  ),
  DATABASE_URL: `postgres://postgres:postgres@${server.getServerConn()}/postgres`,
  DATABASE_URL_UNPOOLED: "postgres://127.0.0.1:1/none",
  BETTER_AUTH_URL: site,
  ALLOWED_EMAIL: me,
  PLAID_ENV: "sandbox",
};
Object.assign(process.env, settings, { TZ: "UTC" }); // The live server runs in UTC.

/* ---------- The internet: a fake Google and fake banks ---------- */

const google = generateKeyPairSync("rsa", { modulusLength: 2048 });
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
function idToken(email: string) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: "https://accounts.google.com", aud: settings.GOOGLE_CLIENT_ID, sub: email, email, email_verified: true, name: "Me", iat: now, exp: now + 3600 };
  const unsigned = `${encode({ alg: "RS256", kid: "test" })}.${encode(claims)}`;
  return `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(google.privateKey, "base64url")}`;
}

type Account = { id: string; type: string; subtype?: string; balance: number };
/** `amount` is how you'd say it: negative when you spend. `sure` is whether Plaid is confident of its category. */
export type Transaction = {
  id: string;
  amount: number;
  date: string;
  name?: string;
  account?: string;
  category?: string;
  sure?: boolean;
  pending?: boolean;
  replaces?: string;
};
type News = { added?: Transaction[]; modified?: Transaction[]; removed?: string[] };

/** A bank as Plaid shows it. Push to `news` for each batch of transactions it has to tell. */
export class Bank {
  accounts: Account[] = [{ id: "checking", type: "depository", balance: 0 }];
  news: News[] = [];
  /** What was paid into its investment accounts. */
  paidIn: { id: string; account: string; date: string; amount: number }[] = [];
  swaps = 0;
  /** Called before it answers. Throw to lose the reply, or return a response to send instead. */
  trouble: (path: string, body: { cursor?: string }) => Response | void = () => {};

  answer(path: string, body: { cursor?: string }) {
    if (path === "/accounts/get") {
      const accounts = this.accounts.map(({ id, type, subtype = null, balance }) => ({
        account_id: id, name: id, mask: null, type, subtype, balances: { current: balance },
      }));
      return { accounts };
    }
    if (path === "/investments/transactions/get") {
      const paid = this.paidIn.map(({ id, account, date, amount }) => ({
        investment_transaction_id: id, account_id: account, date, amount: -amount, type: "cash", subtype: "contribution",
      }));
      return { investment_transactions: paid, total_investment_transactions: paid.length };
    }
    const at = Number(body.cursor ?? 0);
    const { added = [], modified = [], removed = [] } = this.news[at] ?? {};
    const tell = (item: Transaction) => ({
      transaction_id: item.id,
      account_id: item.account ?? this.accounts[0].id,
      date: item.date,
      authorized_date: null,
      amount: -item.amount, // Plaid counts money going out as positive.
      name: item.name ?? item.id,
      merchant_name: null,
      personal_finance_category: { detailed: item.category ?? "OTHER_OTHER", confidence_level: item.sure === false ? "LOW" : "HIGH" },
      pending: item.pending ?? false,
      pending_transaction_id: item.replaces ?? null,
    });
    const next = Math.min(at + 1, this.news.length);
    return {
      added: added.map(tell),
      modified: modified.map(tell),
      removed: removed.map((transaction_id) => ({ transaction_id })),
      next_cursor: String(next),
      has_more: next < this.news.length,
    };
  }
}
const banks = new Map<string, Bank>();

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname === "localhost") return realFetch(input, init);
  if (url.host === "oauth2.googleapis.com") {
    const email = new URLSearchParams(String(init?.body)).get("code")!;
    return Response.json({ access_token: "made-up", id_token: idToken(email), token_type: "Bearer", expires_in: 3600 });
  }
  if (url.host === "www.googleapis.com") {
    return Response.json({ keys: [{ ...google.publicKey.export({ format: "jwk" }), kid: "test", alg: "RS256", use: "sig" }] });
  }
  if (url.host === "sandbox.plaid.com") {
    const body = JSON.parse(String(init?.body));
    const code = body.public_token ?? body.access_token.replace("access-sandbox-", "");
    const bank = banks.get(code)!;
    if (body.public_token) bank.swaps++;
    const instead = bank.trouble(url.pathname, body);
    if (instead) return instead;
    return Response.json(body.public_token ? { access_token: `access-sandbox-${code}`, item_id: code } : bank.answer(url.pathname, body));
  }
  throw new Error(`Tests can’t reach ${url.host}`);
};

/* ---------- The app ---------- */

const [{ db }, auth, sync, reminders, mcp, changes, items, flow, money, bankSync, worth] = [
  await import("@/db"),
  await import("@/lib/auth"),
  await import("@/app/sync/route"),
  await import("@/app/api/reminders/route"),
  await import("@/app/api/mcp/route"),
  await import("@/lib/changes"),
  await import("@/lib/items"),
  await import("@/lib/flow"),
  await import("@/lib/money"),
  await import("@/lib/bank-sync"),
  await import("@/lib/worth"),
];

/** Signs in with Google, and returns the cookies. Empty if it was refused. */
export async function signIn(email = me) {
  const cookiesOf = (response: Response) =>
    response.headers.getSetCookie().filter((cookie) => !/max-age=0/i.test(cookie)).map((cookie) => cookie.split(";")[0]);
  const started = await auth.auth.handler(
    new Request(`${site}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: site },
      body: JSON.stringify({ provider: "google", callbackURL: "/" }),
    }),
  );
  const state = new URL((await started.json()).url).searchParams.get("state");
  const back = await auth.auth.handler(
    new Request(`${site}/api/auth/callback/google?${new URLSearchParams({ code: email, state: state! })}`, {
      headers: { Cookie: cookiesOf(started).join("; ") },
    }),
  );
  return cookiesOf(back).filter((cookie) => cookie.includes("session")).join("; ");
}
const cookie = await signIn();

type Made = NewChange & { at?: string };
export type Data = Parameters<typeof changes.apply>[0];

const post = (path: string, body: unknown) =>
  new Request(site + path, { method: "POST", headers: { Cookie: cookie }, body: JSON.stringify(body) });

/** What a signed-in device does: sends its changes, and gets back everything there is. */
export async function send(...made: Made[]) {
  const sent = made.map((change) => ({ at: new Date().toISOString(), ...change }));
  const response = await sync.POST(post("/sync", { changes: sent, parts: ["todos", "journal", "money", "settings"] }));
  const { failed, data } = (await response.json()) as { failed: boolean; data: Required<Data> };
  return { failed, data };
}
export const load = async () => (await send()).data;

/** What a device shows before a change has been sent. */
export const showNow = (data: Data, made: Made) => changes.apply(data, { at: new Date().toISOString(), ...made });

export const transactions = ({ money }: Data) => items.toItems(money!);
/** What a trip cost, and what it was spent on. */
export function trip(data: Data, id: number) {
  const some = transactions(data).filter((item) => item.trip?.id === id);
  return { cost: items.costOf(some), ids: some.map((item) => item.id).sort() };
}
export const transaction = (data: Data, id: string) => transactions(data).find((item) => item.id === id)!;
export const month = (data: Data, name: string) => items.summarise(transactions(data), name);
/** What's waiting in Sort: one for each question. */
export const asked = (data: Data) => items.questions(transactions(data)).map((item) => item.id);
/** Picks a category, as tapping it does. Returns how to undo it. */
export async function pick(id: string, category: Parameters<typeof items.answer>[2], onlyThis = false) {
  const { money } = await load();
  const made = items.answer(money, transaction({ money }, id), category, onlyThis);
  await send(made);
  return items.undo(money, id, made);
}
/** What the diagram says you invested. */
export function invested(data: Data, name: string) {
  const paidIn = data.money!.contributions.filter(({ date }) => date.startsWith(name)).reduce((sum, { amount }) => sum + amount, 0);
  return flow.moneyFlow(month(data, name), paidIn)!.out.find((band) => band.of === "invested")!.cents / 100;
}
export const netWorth = ({ money }: Data) =>
  worth.netWorthParts(money!.banks.flatMap((bank) => bank.accounts)).flatMap(([, some]) => some).reduce((sum, { balance }) => sum + balance, 0);

/** Checks whether it's time for the reminder, and returns how many todos it's about. */
export async function remind() {
  const response = await reminders.GET(new Request(site, { headers: { Authorization: `Bearer ${settings.CRON_SECRET}` } }));
  return ((await response.json()) as { due?: number }).due ?? 0;
}

/** Calls a tool as an agent does. Returns undefined if it was refused. */
export async function agent(name: string, args: object) {
  const response = await mcp.POST(
    new Request(`${site}/api/mcp`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.MCP_API_KEY}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    }),
  );
  const text = await response.text();
  const { result } = JSON.parse(text.match(/^data: (.*)$/m)?.[1] ?? text);
  return !result || result.isError ? undefined : JSON.parse(result.content[0].text);
}

/** The banks Monad allows, by Plaid's ids. */
export const chase = "ins_56";
export const amex = "ins_10";
export const fidelity = "ins_12";

/** Connects a bank. Returns what went wrong, if anything. */
export async function connect(institution: string, bank: Bank) {
  banks.set(institution, bank);
  return money.connectBank(institution, institution);
}
export const updateBanks = bankSync.syncBanks;
export const worthByDay = async () => (await load()).money.days.map(({ day, total }) => [day, total]);

/** Empties the database, so tests don't depend on each other. */
export async function startFresh() {
  const { rows } = await database.query<{ name: string }>("select tablename as name from pg_tables where schemaname = 'public'");
  await database.exec(`truncate ${rows.map(({ name }) => `"${name}"`).join()} restart identity cascade`);
}

after(async () => {
  await db.$client.end();
  await server.stop();
  await database.close();
});
