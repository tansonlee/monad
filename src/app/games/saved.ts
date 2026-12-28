import { useSyncExternalStore } from "react";
import { today } from "@/lib/dates";
import type { Line } from "./shapes";

// Only in memory, so closing the app forgets it all. Nothing is ever stored.

type Saved = {
  cut: Record<string, Line>; // By day.
  placed: Record<string, boolean[]>; // By game and day: whether each placement was right, so far.
  ducks: Record<string, string[]>; // By day: the order you checked.
  bestCut: number;
  best: Record<string, number>; // By game.
  muted: boolean;
};

let kept = "{}";
const listeners = new Set<() => void>();
const parse = (text: string): Saved => ({ cut: {}, placed: {}, ducks: {}, bestCut: 0, best: {}, muted: false, ...JSON.parse(text) });

function subscribe(listener: () => void) {
  listeners.add(listener);
  localStorage.removeItem("games"); // Left by an earlier version, which did store it.
  document.addEventListener("visibilitychange", listener); // It may be a new day.
  return () => {
    listeners.delete(listener);
    document.removeEventListener("visibilitychange", listener);
  };
}

/** Nothing until the page is on a device, because the server doesn't know your day. */
export function useSaved() {
  const found = useSyncExternalStore(subscribe, () => today() + kept, () => "");
  return found ? { today: found.slice(0, 10), saved: parse(found.slice(10)) } : undefined;
}

export const getSaved = () => parse(kept);
export function save(news: Partial<Saved>) {
  kept = JSON.stringify({ ...getSaved(), ...news });
  listeners.forEach((listener) => listener());
}
