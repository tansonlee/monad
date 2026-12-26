import assert from "node:assert/strict";
import { before, beforeEach, describe, test } from "node:test";
import * as app from "./app.mjs";

/** What you'd see on the screen, whatever order it arrives in. */
function screen(data: app.Data) {
  const todos = data.todos!.toSorted((a, b) => a.id - b.id);
  const spending = app.transactions(data).toSorted((a, b) => a.id.localeCompare(b.id));
  return JSON.parse(JSON.stringify({ todos, journal: data.journal, trips: data.money!.trips, settings: data.settings, spending, month: app.month(data, "2026-12") }));
}

describe("every change looks the same before it’s sent, after, and if it’s sent twice", () => {
  before(async () => {
    await app.startFresh();
    const bank = new app.Bank();
    const date = "2026-12-10";
    bank.news.push({
      added: [
        { id: "gym", date, amount: -30, name: "Climb 12345678" },
        { id: "old gym", date, amount: -30, name: "Climb 87654321" },
        { id: "shop", date, amount: -20, category: "GENERAL_MERCHANDISE_OTHER", sure: false },
        { id: "lent", date, amount: -40, name: "Zelle to Sam", category: "TRANSFER_OUT_ACCOUNT_TRANSFER" },
        { id: "returned", date, amount: 40, name: "Zelle from Sam", category: "TRANSFER_IN_ACCOUNT_TRANSFER" },
      ],
    });
    await app.connect(app.chase, bank);
    await app.updateBanks();
  });

  const [id, step, day] = [1_000_000_001, 1_000_000_002, "2026-12-20"];
  const trip = { id, name: "Lisbon", countries: ["PT"], start: "2026-12-05", end: "2026-12-12" };
  const changes: Parameters<typeof app.showNow>[1][] = [
    { type: "addTodo", id, title: "Water the plants", notes: "All of them", dueDate: day },
    { type: "addSubtask", id: step, todoId: id, title: "Fill the can" },
    { type: "tickSubtask", id: step, done: true },
    { type: "editTodo", id, values: { done: true } },
    { type: "editTodo", id, values: { done: false, title: "Water the ferns", dueDate: null } },
    { type: "removeSubtask", id: step },
    { type: "removeTodo", id },
    { type: "rate", day, area: "Body", score: 5 },
    { type: "rate", day, area: "Body", score: null },
    { type: "tick", day, area: "People", item: "Sam", on: true },
    { type: "tick", day, area: "People", item: "Sam", on: false },
    { type: "write", day: "2026-12-19", text: "A good day", was: "" },
    { type: "write", day: "2026-12-19", text: "A great day", was: "A good day" },
    {
      type: "answer",
      row: { id: "gym", choice: "Fun", paysBack: null },
      keep: [{ ids: ["old gym"], from: null, to: "Other" }],
      rule: { name: "climb", category: "Fun" },
    },
    { type: "answer", row: { id: "gym", choice: null, paysBack: null }, rule: { name: "climb" } },
    { type: "rename", id: "shop", to: "Present" },
    { type: "payBack", id: "returned", purchaseId: "lent" },
    { type: "saveTrip", trip },
    { type: "saveTrip", trip: { ...trip, name: "Lisbon and Porto", countries: ["PT", "ES"] } },
    { type: "setTrip", id: "lent", tripId: trip.id },
    { type: "setTrip", id: "lent", tripId: null },
    { type: "setTrip", id: "shop", tripId: trip.id },
    { type: "removeTrip", id: trip.id },
    { type: "remind", time: "07:30", timeZone: "Asia/Tokyo" },
    { type: "remind", timeZone: "Europe/Lisbon" },
    // From older versions of the app, which may still have some to send.
    { type: "sort", id: "gym", category: "Fun", always: true },
    { type: "reset", id: "gym", alsoRule: true },
    { type: "accept", ids: ["shop"] },
  ];
  for (const change of changes) {
    test(JSON.stringify(change), async () => {
      const made = { ...change, at: "2026-12-20T15:00:00.000Z" };
      const before = await app.load();
      const expected = screen(app.showNow(before, made));
      assert.notDeepEqual(expected, screen(before), "It should change something");

      const first = await app.send(made);
      assert.equal(first.failed, false);
      assert.deepEqual(screen(first.data), expected);

      const again = await app.send(made);
      assert.equal(again.failed, false, "It was refused the second time");
      assert.deepEqual(screen(again.data), expected);
    });
  }
});

describe("todos and the journal", () => {
  beforeEach(app.startFresh);

  test("a late resend doesn’t undo what you did since", { todo: "needs a new table to remember what has arrived" }, async () => {
    const add = { type: "addTodo", id: 1_000_000_001, title: "Water the plants" } as const;
    await app.send(add); // Saved, but the phone never hears back.
    await app.send({ type: "removeTodo", id: add.id }); // On the laptop.
    const { data } = await app.send(add); // The phone tries again.
    assert.deepEqual(data.todos, []);
  });

  test("two devices can change the same todo, and it counts as finished when you finished it", async () => {
    const id = 1_000_000_001;
    await app.send({ type: "addTodo", id, title: "Water the plants" });
    await app.send({ type: "editTodo", id, values: { dueDate: "2026-12-24" } }); // The laptop.
    await app.send({ type: "editTodo", id, values: { title: "Water the ferns" } }); // The phone.
    await app.send({ type: "editTodo", id, values: { done: true }, at: "2026-12-18T15:00:00.000Z" }); // On a plane, days ago.
    const { data } = await app.send({ type: "editTodo", id, values: { done: true, notes: "Done!" } }); // The laptop, today.

    const [{ title, dueDate, notes, completedAt }] = data.todos;
    assert.deepEqual({ title, dueDate, notes }, { title: "Water the ferns", dueDate: "2026-12-24", notes: "Done!" });
    assert.equal(completedAt, "2026-12-18T15:00:00.000Z");
  });

  test("words written on two devices are all kept, once each", async () => {
    const day = "2026-12-20";
    const write = async (was: string, text: string) => (await app.send({ type: "write", day, was, text })).data.journal[0].text;
    await app.send({ type: "rate", day, area: "Body", score: 5 }, { type: "tick", day, area: "People", item: "Sam", on: true });

    await write("", "From the laptop");
    const both = await write("", "From the phone"); // It was offline, so it hadn't seen the laptop's.
    assert.match(both, /From the laptop[^]*From the phone/);
    assert.equal(await write("", "From the phone"), both, "Sent twice");

    // Typing on, before the phone knew. Then the same again, and a change to all of it.
    const more = await write("From the phone", "From the phone, still going");
    assert.equal(more, both.replace("the phone", "the phone, still going"));
    assert.equal(await write("From the phone", "From the phone, still going"), more, "Sent twice");
    assert.equal(await write(more, "Just this"), "Just this");
    assert.equal(await write("Just this", ""), "");

    const [{ ratings, extra }] = (await app.load()).journal;
    assert.deepEqual([ratings, extra], [{ Body: 5 }, { People: ["Sam"] }]);
  });

  test("the reminder comes once a day at 8pm in Toronto, and covers what’s due by then", async () => {
    await app.send(
      { type: "addTodo", id: 1, title: "Overdue", dueDate: "2026-12-19" },
      { type: "addTodo", id: 2, title: "Today", dueDate: "2026-12-21" },
      { type: "addTodo", id: 3, title: "Tomorrow", dueDate: "2026-12-22" },
      { type: "addTodo", id: 4, title: "Whenever" },
      { type: "addTodo", id: 5, title: "Finished", dueDate: "2026-12-21" },
      { type: "editTodo", id: 5, values: { done: true } },
    );
    app.setClock("2026-12-22T01:30:00Z"); // 8:30pm in Toronto, but already tomorrow for the server.
    assert.equal(await app.remind(), 2);
    assert.equal(await app.remind(), 0, "It came twice");
    app.setClock("2026-12-22T05:10:00Z"); // Just after midnight, which is too early for the next.
    assert.equal(await app.remind(), 0);
  });

  test("the reminder comes when you ask, where you are", async () => {
    await app.send({ type: "addTodo", id: 1, title: "Water the plants", dueDate: "2026-12-20" });
    const remindAt = (utc: string) => (app.setClock(utc), app.remind());
    app.setClock("2026-12-21T17:00:00Z"); // Noon in Toronto.
    await app.send({ type: "remind", time: "09:00", timeZone: "America/Toronto" });
    assert.equal(await app.remind(), 0, "9am has passed, so it starts tomorrow");
    assert.equal(await remindAt("2026-12-22T13:59:00Z"), 0);
    assert.equal(await remindAt("2026-12-22T14:05:00Z"), 1);

    await app.send({ type: "remind", time: "18:30", timeZone: "America/Toronto" }); // Later the same day.
    assert.equal(await remindAt("2026-12-22T23:35:00Z"), 1);

    await app.send({ type: "remind", timeZone: "Asia/Tokyo" }); // You land.
    assert.equal(await remindAt("2026-12-23T09:00:00Z"), 0); // 6pm there.
    assert.equal(await remindAt("2026-12-23T09:30:00Z"), 1);
  });

  test("agents work on the same todos, and hear when something’s wrong", async () => {
    const todo = await app.agent("add_todo", { title: "Water the plants", dueDate: "2026-12-24" });
    await app.agent("add_subtask", { todoId: todo.id, title: "Fill the can" });
    const [{ title, dueDate, subtasks }] = (await app.load()).todos;
    assert.deepEqual([title, dueDate, subtasks.length], ["Water the plants", "2026-12-24", 1]);

    assert.equal(await app.agent("update_todo", { id: todo.id, dueDate: "2026-02-30" }), undefined);
    assert.equal(await app.agent("update_todo", { id: 5, title: "Nothing here" }), undefined);
    assert.ok(await app.agent("delete_todo", { id: todo.id }));
    assert.deepEqual((await app.load()).todos, []);
  });
});
