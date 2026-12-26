"use client";

import { change, useStore } from "@/components/store";
import type { Entry } from "@/lib/changes";
import { nameDay } from "@/lib/dates";
import { allAreas, nameScore, nextScore, plantScore, ticks } from "@/lib/areas";
import { Guests } from "./guests";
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

/** A garden bed with a plant for each area, then things to tick and who you saw. */
function CheckIn({ day, ratings, extra, people }: CheckInProps) {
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
        {ticks.map(([item, area]) => {
          const on = Boolean(extra[area]?.includes(item));
          return (
            <button key={item} aria-pressed={on} onClick={() => change({ type: "tick", day, area, item, on: !on })}>
              {item}
            </button>
          );
        })}
      </div>
      <Guests day={day} here={extra.People ?? []} people={people} />
    </section>
  );
}
