import type { ComponentProps, ReactNode } from "react";
import { Connection } from "./connection";
import { Mo } from "./mo";
import styles from "./scene.module.css";

type Props = { title: string; mood?: ComponentProps<typeof Mo>["mood"]; children?: ReactNode };

/** The top of every page: its title, Mo, and whatever the page has growing there. The page carries on from the grass. */
export function Scene({ title, mood, children }: Props) {
  return (
    <header className={styles.scene}>
      <svg className={styles.hills} viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
        <path d="M0 14C14 2 30 2 46 12S80 24 100 8V40H0Z" />
        <path d="M0 24C22 14 40 14 60 20S88 24 100 19V40H0Z" />
      </svg>
      <h1>{title}</h1>
      {/* On a phone, the sun or moon opens the settings. */}
      <button className={styles.sun} popoverTarget="settings" aria-label="Settings">
        {"\u2699\uFE0E"}
      </button>
      <Connection />
      <div className={styles.ground}>
        {children}
        <Mo mood={mood} />
      </div>
    </header>
  );
}
