import { useSyncExternalStore } from "react";
import { shiftDay, today } from "@/lib/dates";
import type { Line } from "./shapes";

// Proof of concept: only kept on this device, and cleared when you sign out.

type Saved = {
  cut: Record<string, Line>; // By day.
  timeline: Record<string, boolean[]>; // Whether each placement was right, so far.
  bestCut: number;
  bestTimeline: number;
  muted: boolean;
};

const name = "games";
const listeners = new Set<() => void>();
const read = () => localStorage.getItem(name) ?? "{}";
const parse = (text: string): Saved => ({ cut: {}, timeline: {}, bestCut: 0, bestTimeline: 0, muted: false, ...JSON.parse(text) });

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  document.addEventListener("visibilitychange", listener); // It may be a new day.
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
    document.removeEventListener("visibilitychange", listener);
  };
}

/** Nothing until the page is on a device, because the server doesn't know your day. */
export function useSaved() {
  const found = useSyncExternalStore(subscribe, () => today() + read(), () => "");
  return found ? { today: found.slice(0, 10), saved: parse(found.slice(10)) } : undefined;
}

export const getSaved = () => parse(read());
export function save(news: Partial<Saved>) {
  localStorage.setItem(name, JSON.stringify({ ...getSaved(), ...news }));
  listeners.forEach((listener) => listener());
}

/** Days in a row, up to today, or yesterday if today's is still to play. */
export function streakOf(played: object, today: string) {
  let count = 0;
  let day = Object.hasOwn(played, today) ? today : shiftDay(today, -1);
  for (; Object.hasOwn(played, day); day = shiftDay(day, -1)) count++;
  return count;
}
