import { useSyncExternalStore } from "react";
import { apply, type Data, type Money, type Part, partOf, parts } from "@/lib/changes";
import { toItems } from "@/lib/items";
import type { NewChange } from "@/lib/sync";

// Everything the app shows comes from here: a copy of the data kept on this device, plus changes still to be sent.

/** `sent` means the server might have it, so it can't be edited any more. */
type Change = NewChange & { at: string; tries?: number; sent?: boolean };
type State = { data: Data; waiting: number; offline: boolean; failed: boolean; signedOut: boolean };

const nothing: State = { data: {}, waiting: 0, offline: false, failed: false, signedOut: false };
/**
 * The copy's name. A copy made by an older version lacks anything you've added since, so allow for that. If it can't be
 * read at all, change the number. That ignores it, so there's nothing to show until there's a connection.
 */
const copyName = "data-1";
const hour = 60 * 60 * 1000;

let state = nothing;
let saved: Data = {}; // As the server last sent it.
let running: Promise<void> | undefined;
let retry: ReturnType<typeof setTimeout>;
const wanted = new Set<Part>();
const loaded = new Map<Part, number>(); // When each part last came from the server.
const listeners = new Set<() => void>();

/** Each change has its own entry, so two open tabs can't lose each other's. Their names sort by age. */
const keys = () => Object.keys(localStorage).filter((key) => key.startsWith("change ")).sort();
export const unsent = () => keys().length;
const read = (key: string): Change => JSON.parse(localStorage.getItem(key)!);

function show(news: Partial<State> = {}) {
  const changes = keys().map(read);
  state = { ...state, ...news, waiting: changes.length, data: changes.reduce(apply, saved) };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useStore = () => useSyncExternalStore(subscribe, () => state, () => nothing);

const isWriting = (change: Change, day: string) => change.type === "write" && change.day === day;

let count = 0;
let soon: ReturnType<typeof setTimeout>;
/** Shows a change right away and sends it when it can. */
export function change(made: NewChange) {
  const at = new Date().toISOString();
  // While you're typing, one change grows instead of adding one for each letter.
  const same = made.type === "write" && keys().find((key) => !read(key).sent && isWriting(read(key), made.day));
  const key = same || `change ${Date.now()} ${String(count++).padStart(6, "0")}`;
  localStorage.setItem(key, JSON.stringify({ ...made, ...(same && { was: (read(same) as { was: string }).was }), at }));
  show({ failed: false });
  clearTimeout(soon);
  if (made.type === "write") soon = setTimeout(sync, 700); // Once you pause.
  else void sync();
}

/** Sends what's waiting and gets the latest of these parts. */
export function sync(...some: Part[]) {
  some.forEach((part) => wanted.add(part));
  // One tab at a time, so changes arrive in order.
  return (running ??= navigator.locks.request("sync", send) as unknown as Promise<void>);
}

/** What to send next. Writing goes one change at a time for each day, so the next can keep growing meanwhile. */
function nextBatch() {
  const all = keys().slice(0, 100).map((key) => [key, read(key)] as const);
  const end = all.findIndex(([, it], i) => it.type === "write" && all.slice(0, i).some(([, other]) => isWriting(other, it.day)));
  return end < 0 ? all : all.slice(0, end);
}

async function send() {
  clearTimeout(retry);
  try {
    for (let next = nextBatch(); next.length || wanted.size; next = nextBatch()) {
      const [batch, changes] = [next.map(([key]) => key), next.map(([, it]) => it)];
      for (const [key, it] of next) if (it.type === "write") localStorage.setItem(key, JSON.stringify({ ...it, sent: true }));
      // Whatever changes has to come back too. One from another version of the app may not be listed.
      const asked = [...new Set([...wanted, ...changes.flatMap(({ type }) => partOf[type] ?? [])])];
      const body = JSON.stringify({ changes, parts: asked });
      const response = await fetch("/sync", {
        method: "POST",
        body,
        keepalive: body.length < 20_000, // Finishes even if you close the app. Browsers only allow it for short ones.
        signal: AbortSignal.timeout(20_000),
      });
      if (response.redirected || response.status === 401) {
        show({ signedOut: true }); // What's waiting stays, and is sent after signing in.
        return;
      }
      if (!response.ok) throw new Error(`Syncing failed with ${response.status}`);
      const reply: { saved: number; failed: boolean; data: Data } = await response.json();

      batch.slice(0, reply.saved).forEach((key) => localStorage.removeItem(key));
      const stuck = reply.failed ? batch[reply.saved] : undefined;
      const tries = stuck ? (read(stuck).tries ?? 0) + 1 : 0;
      const words = stuck && read(stuck).type === "write"; // Never dropped.
      if (stuck && (words || tries < 3)) localStorage.setItem(stuck, JSON.stringify({ ...read(stuck), tries }));
      else if (stuck) localStorage.removeItem(stuck); // It'll never work, so don't hold up the rest.

      saved = { ...saved, ...reply.data };
      for (const part of asked) {
        wanted.delete(part);
        loaded.set(part, Date.now());
      }
      show({ offline: false, ...(stuck && !words && tries === 3 && { failed: true }) });
      void keep(asked).catch(() => {}); // A full disk only means no copy.
      if (words) throw new Error("Words couldn’t be saved"); // Tries again in a moment.
    }
  } catch {
    show({ offline: true });
    retry = setTimeout(sync, 5000);
  } finally {
    running = undefined;
  }
}

/** Keeps a copy for opening without a connection. */
async function keep(some: Part[]) {
  const copy = await caches.open(copyName);
  await Promise.all(some.map((part) => copy.put(`/${part}`, Response.json(saved[part]))));
}

let started: Promise<void> | undefined;
/** Shows the copy straight away. */
const start = () =>
  (started ??= (async () => {
    const copy = await caches.open(copyName);
    const found = await Promise.all(parts.map(async (part) => [part, await (await copy.match(`/${part}`))?.json()]));
    saved = { ...Object.fromEntries(found.filter(([, value]) => value)), ...saved };
    show();
  })());

/** Words an older version of the app kept in its own way. Can go once every device has opened this one. */
function adoptDrafts() {
  for (const key of Object.keys(localStorage).filter((key) => key.startsWith("journal "))) {
    const day = key.slice("journal ".length);
    const draft: { text: string; saved: string; mine: string[] } = JSON.parse(localStorage.getItem(key)!);
    const now = saved.journal?.find((entry) => entry.day === day)?.text ?? "";
    change({ type: "write", day, text: draft.text, was: draft.mine.includes(now) ? now : draft.saved });
    localStorage.removeItem(key);
  }
}

/** Call when you come to a page. The other parts come along once an hour, so they're ready to be opened offline. */
export async function catchUp(part?: Part) {
  await start();
  adoptDrafts();
  show(); // It may be a new day.
  void sync(...parts.filter((each) => each === part || Date.now() - (loaded.get(each) ?? 0) > hour));
}

/** Whether this has come from the server since the app opened, instead of from the copy. */
export const isFresh = (part: Part) => loaded.has(part);

/** Removes everything from this device. */
export async function forget() {
  localStorage.clear();
  saved = {};
  for (const name of await caches.keys()) await caches.delete(name);
}

let itemsFor: Money | undefined;
let items: ReturnType<typeof toItems> = [];
/** Every transaction, worked out once for all who ask. */
export function itemsOf(money: Money) {
  if (money !== itemsFor) [itemsFor, items] = [money, toItems(money)];
  return items;
}
