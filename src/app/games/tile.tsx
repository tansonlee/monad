import type { ReactNode } from "react";
import { type Event, nameYear } from "./events";
import { hints } from "./hints";
import styles from "./tile.module.css";

/** One event. Tapping it shows its hint. `lead` goes in front, in place of its picture. */
export function Tile({ event, hinting, lead, children }: { event: Event; hinting: boolean; lead?: ReactNode; children?: ReactNode }) {
  const { name, icon } = event;
  return (
    <>
      {lead ?? (
        <span className={styles.icon} aria-hidden>
          {icon}
        </span>
      )}
      {hinting ? (
        <span key="hint" className={styles.hint} role="status">
          <small>{name}</small>
          {hints[name]}
        </span>
      ) : (
        <span key="name">
          {lead && <span aria-hidden>{icon} </span>}
          {name}
        </span>
      )}
      {children || <i className={styles.grip} aria-hidden />}
    </>
  );
}

const words: Record<string, string> = { "✓": "Right", "✕": "Wrong" };
export function Year({ event, mark }: { event: Event; mark?: string }) {
  return (
    <b className={styles.year}>
      {nameYear(event.year)}
      {mark && <small aria-label={words[mark] ?? "Moved"}>{mark}</small>}
    </b>
  );
}
