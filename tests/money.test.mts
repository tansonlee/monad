import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import * as app from "./app.mjs";

const out = "TRANSFER_OUT_ACCOUNT_TRANSFER";
const into = "TRANSFER_IN_ACCOUNT_TRANSFER";
const cardPayment = "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT";

let bank: app.Bank; // Chase, with a checking account and a card.
/** The bank has news, and Monad reads it. */
async function hear(...added: app.Transaction[]) {
  bank.news.push({ added });
  await app.updateBanks();
  return app.load();
}

beforeEach(async () => {
  await app.startFresh();
  bank = new app.Bank();
  bank.accounts.push({ id: "card", type: "credit", balance: 0 });
  await app.connect(app.chase, bank);
});

test("a month adds up to the cent, after refunds, paybacks and card payments", async () => {
  await hear(
    { id: "pay", date: "2026-12-15", amount: 2000, category: "INCOME_WAGES" },
    { id: "rent", date: "2026-12-01", amount: -900, category: "RENT_AND_UTILITIES_RENT" },
    { id: "food", date: "2026-12-02", amount: -60.1, account: "card", category: "FOOD_AND_DRINK_GROCERIES" },
    { id: "more food", date: "2026-12-09", amount: -20.2, account: "card", category: "FOOD_AND_DRINK_GROCERIES" },
    { id: "refund", date: "2026-12-10", amount: 10.05, account: "card", category: "FOOD_AND_DRINK_GROCERIES" },
    { id: "dinner", date: "2026-12-20", amount: -90.3, account: "card", category: "FOOD_AND_DRINK_RESTAURANT" },
    { id: "friend", date: "2027-01-03", amount: 45.15, name: "Zelle from Sam", category: into },
    { id: "card bill", date: "2026-12-05", amount: -300, category: cardPayment },
    { id: "card paid", date: "2026-12-04", amount: 300, account: "card", category: cardPayment },
    { id: "mystery", date: "2026-12-06", amount: -500, name: "Zelle to Alex", category: out },
  );
  const { data } = await app.send({ type: "payBack", id: "friend", purchaseId: "dinner" });

  const { spent, rent, income, unsorted } = app.month(data, "2026-12");
  assert.deepEqual({ spent, rent, income, unsorted }, { spent: 615.4, rent: 900, income: 2000, unsorted: 1 });
  const january = app.month(data, "2027-01");
  assert.deepEqual([january.spent, january.income, january.unsorted], [0, 0, 0], "The payback belongs to December");
  assert.equal(app.month(data, "2026").spent, 615.4);
});

test("money moved between your accounts isn’t spending, even the same amount every week", async () => {
  bank.accounts.push({ id: "savings", type: "depository", balance: 0 });
  const data = await hear(
    { id: "week 1 out", date: "2026-12-01", amount: -200, category: out },
    { id: "week 1 in", date: "2026-12-05", amount: 200, account: "savings", category: into },
    { id: "week 2 out", date: "2026-12-08", amount: -200, category: out },
    { id: "week 2 in", date: "2026-12-12", amount: 200, account: "savings", category: into },
    // Too far apart to be the same money, so it has to ask.
    { id: "lonely out", date: "2026-12-01", amount: -75, category: out },
    { id: "lonely in", date: "2026-12-15", amount: 75, account: "savings", category: into },
  );
  const asks = app.transactions(data).filter((item) => !item.category).map((item) => item.id);
  assert.deepEqual(asks.sort(), ["lonely in", "lonely out"]);
  assert.equal(app.month(data, "2026-12").spent, 0);
});

test("what you picked survives a purchase clearing and the bank changing its mind", async () => {
  await hear(
    { id: "pending", date: "2026-12-10", amount: -50, account: "card", category: "OTHER_OTHER", pending: true },
    { id: "friend", date: "2026-12-11", amount: 25, name: "Zelle from Sam", category: into },
  );
  await app.send(
    { type: "sort", id: "pending", category: "Fun", always: false },
    { type: "rename", id: "pending", to: "Concert" },
    { type: "payBack", id: "friend", purchaseId: "pending" },
  );
  bank.news.push({
    added: [{ id: "cleared", replaces: "pending", date: "2026-12-10", amount: -60, account: "card", category: "OTHER_OTHER" }],
    removed: ["pending"],
  });
  await app.updateBanks();
  bank.news.push({ modified: [{ id: "cleared", date: "2026-12-10", amount: -61, account: "card", category: "TRAVEL_FLIGHTS" }] });
  await app.updateBanks();

  const data = await app.load();
  assert.equal(app.transactions(data).length, 2);
  const { name, category, amount } = app.transaction(data, "cleared");
  assert.deepEqual({ name, category, amount }, { name: "Concert", category: "Fun", amount: -61 });
  assert.deepEqual(app.month(data, "2026-12").spending, [{ category: "Fun", spent: 36 }]);
});

test("a trip costs everything you added to it, less paybacks, and your months stay the same", async () => {
  await hear(
    { id: "flight", date: "2026-08-01", amount: -400.1, category: "TRAVEL_FLIGHTS" },
    { id: "dinner", date: "2026-12-03", amount: -90.3, account: "card", category: "FOOD_AND_DRINK_RESTAURANT", pending: true },
    { id: "friend", date: "2026-12-20", amount: 45.15, name: "Zelle from Sam", category: into },
    { id: "groceries", date: "2026-12-04", amount: -30, category: "FOOD_AND_DRINK_GROCERIES" },
  );
  const id = 1_000_000_001;
  await app.send(
    { type: "saveTrip", trip: { id, name: "Lisbon", countries: ["PT"], start: "2026-12-02", end: "2026-12-06" } },
    { type: "setTrip", id: "flight", tripId: id },
    { type: "setTrip", id: "dinner", tripId: id },
  );
  bank.news.push({
    added: [{ id: "cleared", replaces: "dinner", date: "2026-12-03", amount: -90.3, account: "card", category: "FOOD_AND_DRINK_RESTAURANT" }],
    removed: ["dinner"],
  });
  await app.updateBanks();
  const { data } = await app.send({ type: "payBack", id: "friend", purchaseId: "cleared" });
  assert.deepEqual(app.trip(data, id), { cost: 445.25, ids: ["cleared", "flight", "friend"] });
  assert.deepEqual([app.month(data, "2026-08").spent, app.month(data, "2026-12").spent], [400.1, 75.15]);

  // Deleted on the laptop, before the phone sends one more for it.
  await app.send({ type: "removeTrip", id });
  const late = await app.send({ type: "setTrip", id: "groceries", tripId: id });
  assert.equal(late.failed, false);
  assert.equal(app.transactions(late.data).length, 4);
  assert.equal(app.month(late.data, "2026-12").spent, 75.15);
});

test("an answer covers a place from now on, and never changes what’s already sorted", async () => {
  const gym = (id: string, date: string, more = {}) => ({ id, date, amount: -30, name: `Climb Club ${id}`, ...more });
  await hear(gym("11112222", "2026-10-01"), gym("22223333", "2026-11-01"));
  const picked = async (...ids: string[]) => {
    const data = await app.load();
    return ids.map((id) => app.transaction(data, id).category);
  };

  await app.pick("22223333", "Fun");
  await hear(gym("33334444", "2026-12-01"));
  assert.deepEqual(await picked("11112222", "22223333", "33334444"), ["Other", "Fun", "Fun"]);

  const undo = await app.pick("33334444", "Shopping");
  await app.pick("22223333", "Travel", true);
  await hear(gym("44445555", "2026-12-10"));
  assert.deepEqual(await picked("11112222", "22223333", "33334444", "44445555"), ["Other", "Travel", "Shopping", "Shopping"]);

  await app.send(undo);
  await hear(gym("55556666", "2026-12-20"));
  assert.deepEqual(await picked("11112222", "22223333", "33334444", "55556666"), ["Other", "Travel", "Fun", "Fun"]);
});

test("a place is asked about once, but a person every time, and paying them already counts", async () => {
  const shop = { name: "Pine", category: "GENERAL_MERCHANDISE_OTHER", sure: false };
  const sam = { name: "Zelle to Sam", category: out };
  const before = await hear(
    { id: "pine 1", date: "2026-11-20", amount: -28, ...shop },
    { id: "pine 2", date: "2026-12-08", amount: -64, ...shop },
    { id: "sam 1", date: "2026-12-09", amount: -38, ...sam },
  );
  assert.equal(app.asked(before).length, 2);
  assert.equal(app.month(before, "2026-12").spent, 102);

  await app.pick("pine 2", "Home");
  await app.pick("sam 1", "Fun");
  const data = await hear(
    { id: "pine 3", date: "2026-12-11", amount: -41, ...shop },
    { id: "sam 2", date: "2026-12-12", amount: -10, ...sam },
  );
  assert.deepEqual(app.asked(data), ["sam 2"]);
  assert.deepEqual(["pine 1", "pine 3"].map((id) => app.transaction(data, id).category), ["Home", "Home"]);
});

test("a place you sorted before Monad remembered them is remembered when you go back", async () => {
  await hear(
    { id: "before", date: "2026-10-01", amount: -9, name: "Kettle", category: "FOOD_AND_DRINK_RESTAURANT" },
    { id: "picked", date: "2026-11-01", amount: -9, name: "Kettle", category: "FOOD_AND_DRINK_RESTAURANT" },
  );
  await app.send({ type: "sort", id: "picked", category: "Quick bites", always: false });
  const data = await hear({ id: "again", date: "2026-12-10", amount: -9, name: "Kettle", category: "FOOD_AND_DRINK_RESTAURANT" });
  const categories = ["before", "picked", "again"].map((id) => app.transaction(data, id).category);
  assert.deepEqual(categories, ["Eating out", "Quick bites", "Quick bites"]);
});

test("an update that breaks half way loses nothing, and doesn’t hold up other banks", async () => {
  const other = new app.Bank();
  other.accounts[0].id = "amex";
  other.news.push({ added: [{ id: "elsewhere", date: "2026-12-01", amount: -1 }] });
  await app.connect(app.amex, other);

  bank.news.push(
    { added: [{ id: "first", date: "2026-12-01", amount: -1 }] },
    { added: [{ id: "second", date: "2026-12-02", amount: -1 }], removed: ["first"] },
    { added: [{ id: "third", date: "2026-12-03", amount: -1 }] },
  );
  const ids = async () => app.transactions(await app.load()).map((item) => item.id).sort();
  bank.trouble = (_, { cursor }) => (cursor === "2" ? new Response("{}", { status: 500 }) : undefined);
  await app.updateBanks();
  assert.ok((await ids()).includes("elsewhere"));

  bank.trouble = () => {};
  await app.updateBanks();
  assert.deepEqual(await ids(), ["elsewhere", "second", "third"]);
});

test("investing counts once, whether it comes from your pay or your bank", async () => {
  const fidelity = new app.Bank();
  fidelity.accounts = [{ id: "work plan", type: "investment", subtype: "401k", balance: 500 }];
  fidelity.paidIn = [{ id: "from pay", account: "work plan", date: "2026-12-15", amount: 500 }];
  await app.connect(app.fidelity, fidelity);
  const sent = await hear({ id: "sent", date: "2026-12-10", amount: -1000, category: "TRANSFER_OUT_INVESTMENT_AND_RETIREMENT_FUNDS" });
  assert.equal(app.invested(sent, "2026-12"), 1500);

  fidelity.accounts.push({ id: "my own", type: "investment", subtype: "ira", balance: 1000 });
  fidelity.paidIn.push({ id: "arrived", account: "my own", date: "2026-12-11", amount: 1000 });
  await app.updateBanks();
  assert.equal(app.invested(await app.load(), "2026-12"), 1500);
});

test("net worth subtracts what you owe, and keeps one total for each day in Toronto", async () => {
  bank.accounts = [{ id: "card", type: "credit", balance: 300 }];
  const other = new app.Bank();
  other.accounts[0] = { id: "savings", type: "depository", balance: 1000 };
  await app.connect(app.amex, other);

  app.setClock("2026-12-21T01:30:00Z"); // 8:30pm on the 20th.
  await app.updateBanks();
  app.setClock("2026-12-21T03:30:00Z"); // 10:30pm, still the 20th.
  other.accounts[0].balance = 1100;
  await app.updateBanks();
  assert.deepEqual(await app.worthByDay(), [["2026-12-20", 800]]);

  app.setClock("2026-12-22T02:00:00Z");
  other.accounts[0].balance = 1200;
  bank.trouble = () => new Response("{}", { status: 500 }); // Its last balance still counts.
  await app.updateBanks();
  assert.deepEqual(await app.worthByDay(), [["2026-12-20", 800], ["2026-12-21", 900]]);
  assert.equal(app.netWorth(await app.load()), 900);
});

test("an account you closed no longer counts towards what you’re worth", { todo: "Tanson to decide what happens to it" }, async () => {
  bank.accounts = [
    { id: "checking", type: "depository", balance: 500 },
    { id: "old savings", type: "depository", balance: 1000 },
  ];
  await app.updateBanks();
  bank.accounts = [{ id: "checking", type: "depository", balance: 1500 }]; // You moved it all and closed the other.
  await app.updateBanks();
  assert.equal(app.netWorth(await app.load()), 1500);
});

test("connecting a bank never uses more than one of the ten connections", async () => {
  const twice = new app.Bank();
  const results = await Promise.all([app.connect(app.amex, twice), app.connect(app.amex, twice)]);
  assert.equal(results.filter((problem) => !problem).length, 1);
  assert.equal(twice.swaps, 1);

  await app.startFresh();
  const refused = new app.Bank();
  refused.trouble = () => Response.json({ error_code: "INVALID_PUBLIC_TOKEN" }, { status: 400 });
  assert.ok(await app.connect(app.amex, refused));
  assert.equal(await app.connect(app.amex, new app.Bank()), undefined, "Nothing was used, so you can try again");

  await app.startFresh();
  const lost = new app.Bank();
  lost.trouble = () => {
    throw new TypeError("The connection dropped");
  };
  await assert.rejects(async () => app.connect(app.amex, lost)); // It may have been used. Nobody can tell.
  const retry = new app.Bank();
  assert.ok(await app.connect(app.amex, retry));
  assert.equal(retry.swaps, 0);
});
