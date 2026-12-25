"use client";

import { useSearchParams } from "next/navigation";
import { Scene } from "@/components/scene";
import { useStore } from "@/components/store";
import { allAreas, nameScore, plantScore } from "@/lib/areas";
import type { Entry } from "@/lib/changes";
import { dayOf, hoursAgo, nameDay, shiftDay } from "@/lib/dates";
import styles from "./journal.module.css";
import { Today } from "./today";
import { GoToDay, Week } from "./week";

/** Shows today, or the day in the address. */
export function Journal() {
  const asked = useSearchParams().get("day") ?? "";
  const { journal: entries } = useStore().data;
  if (!entries) return <Scene title="Journal" />;
  // Until 4am it's still last night.
  const today = dayOf(hoursAgo(4));
  const day = /^\d{4}-\d\d-\d\d$/.test(asked) && Date.parse(asked) && asked < today ? asked : today;
  const others = entries.filter((entry) => entry.day !== day);
  // The people you see most, to tap instead of typing.
  const people = tally(entries.slice(0, 60).flatMap((entry) => entry.extra.People ?? [])).slice(0, 6).map(([name]) => name);
  return (
    <div className={styles.page}>
      <Week day={day} today={today} written={entries.map((entry) => entry.day)} />
      <Today key={day} day={day} today={today} entry={entries.find((entry) => entry.day === day)} people={people} />
      <Lately today={today} entries={entries} />
      {others.length > 0 && (
        <section>
          <h2>Past entries</h2>
          <ul>
            {others.map(({ day, text, ratings, extra }) => (
              <li key={day}>
                <GoToDay href={`/journal?day=${day}`} className={styles.past}>
                  <small>{nameDay(day, today)}</small>
                  {text ? (
                    <span>{text}</span>
                  ) : (
                    <span>
                      {allAreas.map((area) => ratings[area] && plantScore(area, ratings[area]))} {Object.values(extra).flat().join(", ")}
                    </span>
                  )}
                </GoToDay>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const span = 21;

/** How often each thing comes up, most often first. */
function tally(items: string[]) {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

/** Each area over the last three weeks, once there are a few days to compare. */
function Lately({ today, entries }: { today: string; entries: Entry[] }) {
  const days = Array.from({ length: span }, (_, i) => shiftDay(today, i - span + 1));
  const recent = days.map((day) => entries.find((entry) => entry.day === day));
  if (recent.filter((entry) => entry && Object.keys({ ...entry.ratings, ...entry.extra }).length).length < 3) return null;
  return (
    <section>
      <h2>Lately</h2>
      {allAreas.map((area) => {
        const scores = recent.map((entry) => entry?.ratings[area]);
        const known = scores.filter((score) => score !== undefined);
        const often = tally(recent.flatMap((entry) => entry?.extra[area] ?? [])).slice(0, 5);
        if (!known.length && !often.length) return null;
        const usual = known.length && known.reduce((sum, score) => sum + score, 0) / known.length;
        return (
          <div key={area} className={styles.area}>
            <div className={styles.lately} role="img" aria-label={usual ? `${area}: usually ${nameScore(usual).toLowerCase()}` : area}>
              <span>{area}</span>
              {usual > 0 &&
                scores.map((score, i) => (
                  <i key={days[i]} title={score ? `${nameDay(days[i], today)}: ${nameScore(score)}` : undefined} style={{ height: `${(score ?? 0) * 20}%` }} />
                ))}
              <span>{usual > 0 && plantScore(area, usual)}</span>
            </div>
            {often.length > 0 && <small>{often.map(([item, count]) => `${item} ×${count}`).join(" · ")}</small>}
          </div>
        );
      })}
    </section>
  );
}
