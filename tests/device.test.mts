import assert from "node:assert/strict";
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { after, before, beforeEach, test } from "node:test";
import { type Browser, type BrowserContext, chromium } from "playwright-core";
import * as app from "./app.mjs";

// The built app on a real server, opened in a real Chrome. It uses the same made-up settings and database.

const env = { ...process.env, ...app.settings };
const next = "node_modules/next/dist/bin/next";
let server: ChildProcess | undefined;
let browser: Browser;
let cookie: string;

async function startServer() {
  server = spawn(process.execPath, [next, "start", "-p", new URL(app.site).port], { env, stdio: "ignore" });
  await until(async () => {
    assert.equal(server!.exitCode, null, `The server stopped. Is something else using ${app.site}?`);
    return fetch(`${app.site}/login`).then((response) => response.ok, () => false);
  });
}
async function stopServer() {
  const stopped = new Promise((resolve) => server!.once("exit", resolve));
  server!.kill();
  await stopped;
}

/** Waits for something to become true, for up to 15 seconds. */
async function until(check: () => Promise<boolean>) {
  for (const end = performance.now() + 15_000; !(await check()); ) {
    assert.ok(performance.now() < end, `Waited too long for: ${check}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/** A phone that has opened the app, and is ready to be used offline. */
async function openPhone() {
  const phone = await browser.newContext({ viewport: { width: 402, height: 874 }, timezoneId: "America/Toronto" });
  await signIn(phone);
  const page = await phone.newPage();
  await page.goto(app.site);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForLoadState("networkidle");
  return { phone, page };
}
const signIn = (phone: BrowserContext, cookies = cookie) =>
  phone.addCookies(
    cookies.split("; ").map((each) => {
      const at = each.indexOf("=");
      return { name: each.slice(0, at), value: each.slice(at + 1), url: app.site };
    }),
  );

const titles = async () => (await app.load()).todos.map((todo) => todo.title).sort();

before(async () => {
  app.useRealClock();
  cookie = await app.signIn();
  const built = spawnSync(process.execPath, [next, "build"], { env, encoding: "utf8" });
  assert.equal(built.status, 0, built.stdout + built.stderr);
  await startServer();
  browser = await chromium.launch({ channel: "chrome" });
});
beforeEach(app.startFresh);
after(async () => {
  await browser?.close();
  if (server) await stopServer();
});

test("strangers get nothing, and you get in", async () => {
  assert.equal(await app.signIn("stranger@example.com"), "");

  const change = { type: "addTodo", id: 1_000_000_001, title: "Mine", at: new Date().toISOString() };
  const tool = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_todos", arguments: {} } };
  const doors: [path: string, key: Record<string, string>, request?: { method: string; body: unknown }][] = [
    ["/", { Cookie: cookie }],
    ["/money", { Cookie: cookie }],
    ["/sync", { Cookie: cookie }, { method: "POST", body: { changes: [change], parts: ["todos", "journal", "money"] } }],
    ["/api/mcp", { Authorization: `Bearer ${app.settings.MCP_API_KEY}` }, { method: "POST", body: tool }],
    ["/api/reminders", { Authorization: `Bearer ${app.settings.CRON_SECRET}` }],
  ];
  const knock = (path: string, headers: Record<string, string>, request?: { method: string; body: unknown }) =>
    fetch(app.site + path, {
      ...request,
      body: request && JSON.stringify(request.body),
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers },
      redirect: "manual",
    });
  const wrong = { Cookie: cookie.replace(/=.{20}/g, "=aaaaaaaaaaaaaaaaaaaa"), Authorization: "Bearer undefined" };
  for (const headers of [{}, wrong]) {
    for (const [path, , request] of doors) assert.ok((await knock(path, headers, request)).status > 300, `${path} is open`);
    assert.ok((await knock("/anything-added-later", headers)).status < 400, "New pages should send you to sign in");
  }
  const { todos, journal } = await app.load();
  assert.deepEqual([todos, journal], [[], []]);

  for (const [path, key, request] of doors) assert.equal((await knock(path, key, request)).status, 200, path);
  assert.deepEqual(await titles(), ["Mine"]);
});

test("what you do offline survives closing the app, and arrives once", async () => {
  await app.send({ type: "addTodo", id: 1_000_000_001, title: "Water the plants" });
  const { phone, page } = await openPhone();
  await stopServer();
  await page.close();

  const offline = await phone.newPage();
  await offline.goto(app.site);
  await offline.getByText("Water the plants").waitFor();
  await offline.getByRole("textbox").first().fill("Buy seeds");
  await offline.keyboard.press("Enter");
  await offline.getByText("Buy seeds").waitFor();
  await offline.goto(`${app.site}/journal`);
  await offline.locator("textarea").fill("Written on a plane");
  await offline.close();

  const later = await phone.newPage();
  await later.goto(`${app.site}/journal`);
  await until(async () => (await later.locator("textarea").inputValue()) === "Written on a plane");
  await later.goto(app.site);
  await later.getByText("Buy seeds").waitFor();
  await later.close();
  await startServer();
  await (await phone.newPage()).goto(app.site);
  await until(async () => (await titles()).includes("Buy seeds") && (await app.load()).journal[0]?.text === "Written on a plane");
  assert.deepEqual(await titles(), ["Buy seeds", "Water the plants"]);
  await phone.close();
});

test("a lost reply doesn’t add a todo twice, and running out of sign-in doesn’t lose one", async () => {
  const { phone, page } = await openPhone();
  let lost = 0;
  await phone.route("**/sync", async (route) => {
    await route.fetch(); // It arrives, but the phone never hears back.
    lost++;
    await route.abort();
  });
  await page.getByRole("textbox").first().fill("Buy seeds");
  await page.keyboard.press("Enter");
  await until(async () => lost > 1);
  await phone.unroute("**/sync");

  await phone.clearCookies();
  await page.getByRole("textbox").first().fill("Buy pots");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/login");
  assert.deepEqual(await titles(), ["Buy seeds"]);
  await signIn(phone);
  await page.goto(app.site);
  await until(async () => (await titles()).includes("Buy pots"));
  assert.deepEqual(await titles(), ["Buy pots", "Buy seeds"]);
  await phone.close();
});

test("typing through a bad connection keeps every word once, along with what you wrote elsewhere", async () => {
  const { phone, page } = await openPhone();
  await page.goto(`${app.site}/journal`);
  const words = page.locator("textarea");
  await phone.route("**/sync", async (route) => {
    await route.fetch(); // It arrives, but the phone never hears back.
    await route.abort();
  });
  await words.pressSequentially("Went for a walk");
  await until(async () => (await app.load()).journal.length > 0);
  await words.pressSequentially(" by the lake");
  const day = (await app.load()).journal[0].day;
  await app.send({ type: "write", day, was: "", text: "From the laptop" });
  await phone.unroute("**/sync");
  await words.pressSequentially(" at noon");

  const saved = async () => (await app.load()).journal[0].text;
  await until(async () => (await saved()).includes("Went for a walk by the lake at noon"));
  await page.waitForLoadState("networkidle");
  assert.equal((await saved()).split("walk").length, 2, "Only once");
  assert.ok((await saved()).includes("From the laptop"));
  await until(async () => (await words.inputValue()) === (await saved()));
  await phone.close();
});

test("after midnight, a todo for today is for the new day, but the journal is still last night’s", async () => {
  const { phone, page } = await openPhone();
  await page.clock.install({ time: "2026-12-21T01:30:00-05:00" });
  await page.goto(app.site);
  await page.getByRole("textbox").first().fill("Buy seeds");
  await page.getByRole("checkbox").first().check();
  await page.keyboard.press("Enter");
  await page.goto(`${app.site}/journal`);
  await page.locator("textarea").fill("A late night");
  await until(async () => (await app.load()).journal.length > 0 && (await titles()).length > 0);
  const { todos, journal } = await app.load();
  assert.equal(todos[0].dueDate, "2026-12-21");
  assert.equal(journal[0].day, "2026-12-20");
  await phone.close();
});

test("every year of spending stays within reach, and opening one puts the largest first", async () => {
  const year = new Date().getFullYear() - 2;
  const bank = new app.Bank();
  bank.news.push({
    added: [
      { id: "big", name: "Old Lamp", date: `${year}-03-01`, amount: -90, category: "FOOD_AND_DRINK_GROCERIES" },
      { id: "small", name: "Old Tea", date: `${year}-03-05`, amount: -10, category: "FOOD_AND_DRINK_GROCERIES" },
    ],
  });
  await app.connect(app.chase, bank);
  await app.updateBanks();
  const { phone, page } = await openPhone();
  await page.goto(`${app.site}/money`);
  const order = async () => (await page.locator("#transactions").innerText()).match(/Old \w+/g)?.join();

  await page.getByRole("searchbox").fill("old");
  await page.keyboard.press("Enter");
  await until(async () => (await order()) === "Old Tea,Old Lamp");
  await page.getByRole("link", { name: `All of ${year + 2}` }).click();
  await page.getByRole("link", { name: String(year), exact: true }).click();
  await until(async () => (await order()) === "Old Lamp,Old Tea");
  await phone.close();
});

test("a locked phone shows nothing until it knows it’s you, even offline, and only a new sign-in gets round it", async () => {
  await app.send({ type: "addTodo", id: 1_000_000_001, title: "Private todo" });
  const { phone, page } = await openPhone();
  const passkeys = await phone.newCDPSession(page);
  await passkeys.send("WebAuthn.enable");
  const { authenticatorId } = await passkeys.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true },
  });
  await page.reload(); // It looks for one when it opens.
  const itsMe = (isUserVerified: boolean) => passkeys.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified });
  const todo = page.getByText("Private todo");
  const unlock = page.getByRole("button", { name: "unlock" });
  const google = page.getByRole("button", { name: "Google" });
  const isLocked = async () => {
    await unlock.waitFor();
    await page.waitForLoadState("networkidle");
    return !(await page.content()).includes("Private todo");
  };
  /** Leaves the app, and comes back after some minutes. */
  const leave = async (minutes: number) => {
    const look = (state: string) =>
      page.evaluate((state) => {
        Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      }, state);
    await look("hidden");
    await page.clock.setSystemTime(Date.now() + minutes * 60_000);
    await look("visible");
    await page.clock.setSystemTime(Date.now());
  };

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("switch", { name: "Lock with" }).click();
  await page.getByRole("switch", { name: "Lock with", checked: true }).waitFor();
  await page.getByRole("button", { name: "Lock now" }).click();
  assert.ok(await isLocked());
  await unlock.click();
  await leave(4);
  await todo.waitFor();
  await leave(6);
  assert.ok(await isLocked());

  await stopServer();
  await page.reload();
  assert.ok(await isLocked());
  await itsMe(false);
  await unlock.click();
  await google.waitFor();
  assert.ok(await isLocked());
  await itsMe(true);
  await unlock.click();
  await todo.waitFor();
  await startServer();

  await page.reload();
  await itsMe(false);
  await unlock.click();
  await phone.route("https://accounts.google.com/**", (route) => route.fulfill({ body: "Google" }));
  await google.click();
  await page.waitForURL("https://accounts.google.com/**");
  await page.goto(app.site);
  assert.ok(await isLocked(), "Going back without signing in leaves it locked");
  await signIn(phone, await app.signIn());
  await page.goto(app.site);
  await todo.waitFor();
  await phone.close();
});

test("signing out leaves nothing of yours on the device", async () => {
  await app.send({ type: "addTodo", id: 1_000_000_001, title: "Private todo" });
  await app.send({ type: "write", day: "2026-12-20", text: "Private words", was: "" });
  const { phone, page } = await openPhone();
  const kept = () =>
    page.evaluate(async () => {
      const texts = [JSON.stringify(localStorage)];
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) texts.push(await (await cache.match(request))!.text());
      }
      return texts.join();
    });
  await until(async () => (await kept()).includes("Private todo"));
  await page.locator("footer form button").evaluate((button: HTMLElement) => button.click());
  await page.waitForURL("**/login");
  assert.doesNotMatch(await kept(), /Private/);
  await page.goto(app.site);
  assert.equal(new URL(page.url()).pathname, "/login");
  await phone.close();
});
