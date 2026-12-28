import type { ReactNode } from "react";
import { type Event, nameYear } from "./events";
import { hints } from "./hints";
import styles from "./tile.module.css";

/** One event. Tapping it shows its hint. */
export function Tile({ event: { name }, hinting, lead, children }: { event: Event; hinting: boolean; lead?: ReactNode; children?: ReactNode }) {
  return (
    <>
      {lead}
      <span className={styles.name} data-hinting={hinting || undefined}>
        <span>{name}</span>
        {hinting && (
          <small className={styles.hint} role="status">
            {hints[name]}
          </small>
        )}
      </span>
      {children || <i className={styles.grip} aria-hidden />}
    </>
  );
}

/** Only a wrong one is marked. */
export function Year({ event, wrong }: { event: Event; wrong?: boolean }) {
  return (
    <b className={styles.year} data-wrong={wrong || undefined}>
      {wrong && <small aria-label="Wrong">✕</small>}
      {nameYear(event.year)}
    </b>
  );
}
