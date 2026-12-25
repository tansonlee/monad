"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useOptimistic, useRef, useState } from "react";
import type { z } from "zod";
import { useSave } from "@/components/use-save";
import { nameDay } from "@/lib/dates";
import type { Entry, writing } from "@/lib/journal";
import { allAreas, type Area, nameScore, nextScore, plantScore, ticks } from "@/lib/areas";
import { rate, tick } from "./actions";
import styles from "./journal.module.css";

type Props = { day: string; today: string; entry?: Entry; people: string[] };

/** One day: tap how things are, tick what you did, and write about it. */
export function Today({ day, today, entry, people }: Props) {
  return (
    <>
      <h2>{nameDay(day, today)}</h2>
      <CheckIn day={day} ratings={entry?.ratings ?? {}} extra={entry?.extra ?? {}} people={people} />
      <Writing day={day} text={entry?.text ?? ""} />
    </>
  );
}

/** What you've typed. `saved` is what the server last confirmed, and `mine` is everything of yours it might have. */
type Draft = { text: string; saved: string; mine: string[] };

async function write(values: z.infer<typeof writing>) {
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

type WritingProps = { day: string; text: string };

function Writing({ day, text: latest }: WritingProps) {
  const router = useRouter();
  const [stored, setDraft] = useState<Draft>();
  const [status, setStatus] = useState<"ok" | "retrying" | "conflict" | "signed out">("ok");
  const [tries, setTries] = useState(0);
  const live = useRef<Draft>(undefined);
  const saving = useRef<Promise<void>>(undefined);

  // Once yours is saved, newer words from another device replace it.
  const draft = stored?.text === stored?.saved && !stored?.mine.includes(latest) ? undefined : stored;
  const text = draft?.text ?? latest;

  /** Unsaved words are also kept on this device, in case the page goes away. */
  function change(next: Draft) {
    live.current = next;
    setDraft(next);
    if (next.text === next.saved) localStorage.removeItem(`journal ${day}`);
    else localStorage.setItem(`journal ${day}`, JSON.stringify(next));
  }

  async function save() {
    const now = live.current;
    if (!now || now.text === now.saved || status === "conflict") return;
    change({ ...now, mine: [...new Set([...now.mine, now.text])] });
    try {
      const result = await write({ day, text: now.text, was: now.mine });
      setStatus(result);
      // `now.saved` stays, because the page may not have caught up yet.
      if (result === "ok") change({ text: live.current!.text, saved: now.text, mine: [...new Set([now.saved, ...now.mine.slice(-3), now.text])] });
      if (result !== "signed out") router.refresh();
    } catch {
      setStatus("retrying");
      setTries((count) => count + 1);
    }
  }
  /** One at a time, so an older save can't land last. */
  const queueSave = useEffectEvent(() => {
    saving.current = (saving.current ?? Promise.resolve()).then(save);
  });

  // Saves a moment after you stop typing.
  useEffect(() => {
    const timer = setTimeout(queueSave, status === "retrying" ? 4000 : 700);
    return () => clearTimeout(timer);
  }, [text, status, tries]);

  const restore = useEffectEvent(() => {
    const kept = localStorage.getItem(`journal ${day}`);
    if (kept && !live.current) change(JSON.parse(kept));
  });

  // Picks up words that never got saved, and saves right away when you leave.
  useEffect(() => {
    void Promise.resolve().then(restore);
    const onHide = () => void (document.visibilityState === "hidden" && queueSave());
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      queueSave();
    };
  }, []);

  function keepBoth() {
    change({ text: `${latest}\n\n${text}`, saved: latest, mine: [latest] });
    setStatus("ok");
  }

  return (
    <section className={styles.writing}>
      <textarea
        id="journal"
        aria-label="Journal"
        value={text}
        rows={4}
        maxLength={100_000}
        placeholder="What you did, and what you’re thinking"
        onChange={(event) => change({ ...(draft ?? { saved: latest, mine: [latest] }), text: event.target.value })}
      />
      <p role="status">
        {status === "conflict" ? (
          <>
            You also wrote somewhere else. {!draft?.mine.includes(latest) && <button onClick={keepBoth}>Keep both</button>}
          </>
        ) : status === "signed out" ? (
          <>
            Your words are safe on this device. <Link href="/login">Sign in to save them</Link>
          </>
        ) : status === "retrying" ? (
          "Not saved yet. Your words are safe on this device, and it will keep trying."
        ) : draft && text !== draft.saved ? (
          "Saving…"
        ) : (
          text && "Saved"
        )}
      </p>
    </section>
  );
}

type CheckInProps = { day: string; ratings: Entry["ratings"]; extra: Entry["extra"]; people: string[] };

/** A garden bed with a plant for each area, then things to tick and the people you saw. */
function CheckIn({ day, ratings, extra, people }: CheckInProps) {
  const { failed, save } = useSave();
  const [shown, show] = useOptimistic({ ratings, extra }, (now, change: { ratings?: Entry["ratings"]; extra?: Entry["extra"] }) => ({
    ratings: { ...now.ratings, ...change.ratings },
    extra: { ...now.extra, ...change.extra },
  }));

  function toggle(area: Area, items: string[], on: boolean) {
    save(async () => {
      const others = (shown.extra[area] ?? []).filter((each) => !items.includes(each));
      show({ extra: { [area]: on ? [...others, ...items] : others } });
      for (const item of items) await tick({ day, area: area, item, on });
    });
  }

  function addPeople(form: HTMLFormElement, known: string[]) {
    const names = form.who.value.split(",").map((name: string) => name.trim()).filter(Boolean);
    form.reset();
    // "sam" is the Sam you already have.
    if (names.length) toggle("People", names.map((name: string) => known.find((each) => each.toLowerCase() === name.toLowerCase()) ?? name), true);
  }

  const seen = shown.extra.People ?? [];
  const known = [...new Set([...people, ...seen])];
  const items = [...ticks, ...known.map((name) => [name, "People"] as const)];

  return (
    <section>
      <div className={styles.bed}>
        {allAreas.map((area) => {
          const score = shown.ratings[area];
          return (
            <button
              key={area}
              aria-label={`${area}: ${score ? nameScore(score) : "not rated"}`}
              onClick={() =>
                save(async () => {
                  const next = nextScore(score);
                  show({ ratings: { [area]: next ?? undefined } });
                  await rate({ day, area, score: next });
                })
              }
            >
              <span>
                {score && plantScore(area, score)}
                <i style={{ height: `${(score ?? 0) * 0.625}rem` }} />
              </span>
              {area}
              <small>{score && nameScore(score)}</small>
            </button>
          );
        })}
      </div>
      {!Object.values(shown.ratings).some(Boolean) && <p className={styles.hint}>One tap is rough, two is okay, three is great.</p>}
      <div className={styles.ticks}>
        {items.map(([item, area]) => {
          const on = Boolean(shown.extra[area]?.includes(item));
          return (
            <button key={`${area} ${item}`} aria-pressed={on} onClick={() => toggle(area, [item], !on)}>
              {item}
            </button>
          );
        })}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            addPeople(event.currentTarget, known);
          }}
        >
          <input
            name="who"
            aria-label="Someone you saw"
            placeholder="+ Who you saw"
            autoComplete="off"
            enterKeyHint="done"
            onBlur={(event) => addPeople(event.currentTarget.form!, known)}
          />
        </form>
      </div>
      {failed && <p role="alert">That didn’t save. Please try again.</p>}
    </section>
  );
}
