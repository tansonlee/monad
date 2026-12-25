import type { ComponentProps } from "react";
import { Go } from "@/components/go";
import { Scene } from "@/components/scene";
import scene from "@/components/scene.module.css";
import { plantFor } from "@/components/plants";
import { nameDay, shiftDay } from "@/lib/dates";
import styles from "./journal.module.css";

/** Opens a day at its top. On a phone the page scrolls inside main. */
export const GoToDay = (props: ComponentProps<typeof Go>) => (
  <Go
    {...props}
    onClick={() => {
      window.scrollTo(0, 0);
      document.querySelector("main")?.scrollTo(0, 0);
    }}
  />
);

/** The last seven days. Something grows on each one you wrote or rated; tap a day to open it. */
export function Week({ day, today, written }: { day: string; today: string; written: string[] }) {
  return (
    <Scene title="Journal" mood={written.includes(today) ? "happy" : "awake"}>
      {Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6)).map((each) => {
        const done = written.includes(each);
        return (
          <GoToDay
            key={each}
            href={each === today ? "/journal" : `/journal?day=${each}`}
            className={styles.day}
            aria-current={each === day ? "date" : undefined}
            aria-label={`${nameDay(each, today)}${done ? ", written" : ""}`}
          >
            <span aria-hidden className={done ? scene.grown : undefined}>
              {done ? plantFor(Date.parse(each) / 86_400_000) : "🌱"}
            </span>
            <small aria-hidden>{new Date(each).toLocaleDateString("en", { weekday: "narrow", timeZone: "UTC" })}</small>
          </GoToDay>
        );
      })}
    </Scene>
  );
}
