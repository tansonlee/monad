import type { z } from "zod";
import { sync } from "@/components/store";
import type { writing } from "@/lib/journal";

/** What you've typed. `saved` is what the server last confirmed, and `mine` is everything of yours it might have. */
export type Draft = { text: string; saved: string; mine: string[] };

const prefix = "journal ";
export const readDraft = (day: string): Draft | null => JSON.parse(localStorage.getItem(prefix + day) ?? "null");
/** Unsaved words are kept on this device, in case the page goes away. */
export function keepDraft(day: string, draft: Draft) {
  if (draft.text === draft.saved) localStorage.removeItem(prefix + day);
  else localStorage.setItem(prefix + day, JSON.stringify(draft));
}

/** Writing doesn't wait in line with other changes, because it has to check for words from another device. */
export async function write(values: z.infer<typeof writing>) {
  const body = JSON.stringify(values);
  const response = await fetch("/journal/save", {
    method: "PUT",
    body,
    keepalive: body.length < 20_000, // Finishes even if you close the page. Browsers only allow it for short ones.
    signal: AbortSignal.timeout(10_000), // So a lost connection can't hold up the next try.
  });
  if (response.redirected || response.status === 401) return "signed out";
  if (!response.ok) throw new Error("Not saved");
  return ((await response.json()) as { saved: boolean }).saved ? "ok" : "conflict";
}

/** Sends words left from other days. The open day looks after its own. Returns how many days are left. */
export async function sendDrafts(all = false) {
  const open = all ? undefined : document.getElementById("journal")?.dataset.day;
  let left = 0;
  for (const key of Object.keys(localStorage).filter((key) => key.startsWith(prefix))) {
    const day = key.slice(prefix.length);
    if (day === open) continue;
    const { text, saved, mine } = readDraft(day)!;
    const draft = { text, saved, mine: [...new Set([...mine, text])] };
    keepDraft(day, draft); // If that day is opened meanwhile, it knows these words may have arrived.
    const result = await write({ day, text, was: draft.mine }).catch(() => "failed");
    if (result === "ok" && readDraft(day)?.text === text) localStorage.removeItem(key);
    if (result === "ok") void sync("journal");
    else left++;
  }
  return left;
}
