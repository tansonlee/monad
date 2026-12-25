import { useSyncExternalStore } from "react";
import { apply, type Data, type Money, type Part, parts } from "@/lib/changes";
import { toItems } from "@/lib/items";
import type { NewChange } from "@/lib/sync";

// Everything the app shows comes from here: a copy of the data kept on this device, plus changes still to be sent.

type Change = NewChange & { at: string; tries?: number };
type State = { data: Data; waiting: number; offline: boolean; failed: boolean; signedOut: boolean };

const nothing: State = { data: {}, waiting: 0, offline: false, failed: false, signedOut: false };
/** The copy's name. Change the number if its shape changes, so old copies are ignored. */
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

const partOf = ({ type }: NewChange): Part =>
  type === "rate" || type === "tick" ? "journal" : /Todo|Subtask/.test(type) ? "todos" : "money";

let count = 0;
/** Shows a change right away and sends it when it can. */
export function change(made: NewChange) {
  const key = `change ${Date.now()} ${String(count++).padStart(6, "0")}`;
  localStorage.setItem(key, JSON.stringify({ ...made, at: new Date().toISOString() }));
  show({ failed: false });
  void sync();
}

/** Sends what's waiting and gets the latest of these parts. */
export function sync(...some: Part[]) {
  some.forEach((part) => wanted.add(part));
  // One tab at a time, so changes arrive in order.
  return (running ??= navigator.locks.request("sync", send) as unknown as Promise<void>);
}

async function send() {
  clearTimeout(retry);
  try {
    for (let batch = keys().slice(0, 100); batch.length || wanted.size; batch = keys().slice(0, 100)) {
      const changes = batch.map(read);
      const asked = [...new Set([...wanted, ...changes.map(partOf)])]; // Whatever changes has to come back too.
      const response = await fetch("/sync", {
        method: "POST",
        body: JSON.stringify({ changes, parts: asked }),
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
      if (stuck && tries < 3) localStorage.setItem(stuck, JSON.stringify({ ...read(stuck), tries }));
      else if (stuck) localStorage.removeItem(stuck); // It'll never work, so don't hold up the rest.

      saved = { ...saved, ...reply.data };
      for (const part of asked) {
        wanted.delete(part);
        loaded.set(part, Date.now());
      }
      show({ offline: false, ...(stuck && tries === 3 && { failed: true }) });
      void keep(asked).catch(() => {}); // A full disk only means no copy.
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

/** Call when you come to a page. The other parts come along once an hour, so they're ready to be opened offline. */
export async function catchUp(part?: Part) {
  await start();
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
