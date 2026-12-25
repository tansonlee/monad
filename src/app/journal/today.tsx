"use client";

import { change, useStore } from "@/components/store";
import type { Entry } from "@/lib/changes";
import { nameDay } from "@/lib/dates";
import { allAreas, type Area, nameScore, nextScore, plantScore, ticks } from "@/lib/areas";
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

function Writing({ day, text }: { day: string; text: string }) {
  const { waiting, offline } = useStore();
  return (
    <section className={styles.writing}>
      <textarea
        id="journal"
        aria-label="Journal"
        value={text}
        rows={4}
        maxLength={100_000}
        placeholder="What you did, and what you’re thinking"
        onChange={(event) => change({ type: "write", day, text: event.target.value, was: text })}
      />
      <p role="status">
        {waiting === 0 ? text && "Saved" : offline ? "Safe on this device. It’ll be sent once you’re online." : "Saving…"}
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
