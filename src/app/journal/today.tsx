"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { change, sync } from "@/components/store";
import type { Entry } from "@/lib/changes";
import { nameDay } from "@/lib/dates";
import { allAreas, type Area, nameScore, nextScore, plantScore, ticks } from "@/lib/areas";
import { type Draft, keepDraft, readDraft, write } from "./draft";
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

type WritingProps = { day: string; text: string };

function Writing({ day, text: latest }: WritingProps) {
  const [stored, setDraft] = useState<Draft>();
  const [status, setStatus] = useState<"ok" | "retrying" | "conflict" | "signed out">("ok");
  const [tries, setTries] = useState(0);
  const live = useRef<Draft>(undefined);
  const saving = useRef<Promise<void>>(undefined);

  // Once yours is saved, newer words from another device replace it.
  const draft = stored?.text === stored?.saved && !stored?.mine.includes(latest) ? undefined : stored;
  const text = draft?.text ?? latest;

  function edit(next: Draft) {
    live.current = next;
    setDraft(next);
    keepDraft(day, next);
  }

  async function save() {
    const now = live.current;
    if (!now || now.text === now.saved || status === "conflict") return;
    edit({ ...now, mine: [...new Set([...now.mine, now.text])] });
    try {
      const result = await write({ day, text: now.text, was: now.mine });
      setStatus(result);
      // `now.saved` stays, because the page may not have caught up yet.
      if (result === "ok") edit({ text: live.current!.text, saved: now.text, mine: [...new Set([now.saved, ...now.mine.slice(-3), now.text])] });
      if (result !== "signed out") void sync("journal");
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
    const kept = readDraft(day);
    if (kept && !live.current) edit(kept);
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
    edit({ text: `${latest}\n\n${text}`, saved: latest, mine: [latest] });
    setStatus("ok");
  }

  return (
    <section className={styles.writing}>
      <textarea
        id="journal"
        data-day={day}
        aria-label="Journal"
        value={text}
        rows={4}
        maxLength={100_000}
        placeholder="What you did, and what you’re thinking"
        onChange={(event) => edit({ ...(draft ?? { saved: latest, mine: [latest] }), text: event.target.value })}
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
  function toggle(area: Area, items: string[], on: boolean) {
    for (const item of items) change({ type: "tick", day, area, item, on });
  }

  function addPeople(form: HTMLFormElement, known: string[]) {
    const names = form.who.value.split(",").map((name: string) => name.trim()).filter(Boolean);
    form.reset();
    // "sam" is the Sam you already have.
    if (names.length) toggle("People", names.map((name: string) => known.find((each) => each.toLowerCase() === name.toLowerCase()) ?? name), true);
  }

  const seen = extra.People ?? [];
  const known = [...new Set([...people, ...seen])];
  const items = [...ticks, ...known.map((name) => [name, "People"] as const)];

  return (
    <section>
      <div className={styles.bed}>
        {allAreas.map((area) => {
          const score = ratings[area];
          return (
            <button
              key={area}
              aria-label={`${area}: ${score ? nameScore(score) : "not rated"}`}
              onClick={() => change({ type: "rate", day, area, score: nextScore(score) })}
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
      {!Object.values(ratings).some(Boolean) && <p className={styles.hint}>One tap is rough, two is okay, three is great.</p>}
      <div className={styles.ticks}>
        {items.map(([item, area]) => {
          const on = Boolean(extra[area]?.includes(item));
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
    </section>
  );
}
