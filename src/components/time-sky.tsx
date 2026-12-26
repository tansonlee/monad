"use client";

import { type PointerEvent, useState } from "react";
import { clockIn, nameTime } from "@/lib/dates";
import { Mo } from "./mo";
import styles from "./time-sky.module.css";

// Counted in half hours: from 5 in the morning to 11 at night.
const [first, last] = [10, 46];
const toTime = (half: number) => `${String(Math.floor(half / 2)).padStart(2, "0")}:${half % 2 ? "30" : "00"}`;
const toHalf = (time: string) => Number(time.slice(0, 2)) * 2 + (time.endsWith("30") ? 1 : 0);

/** How far across the sky a time is, in percent. The edges leave room for the whole sun. */
const edge = 8;
const across = (half: number) => edge + ((half - first) / (last - first)) * (100 - 2 * edge);

/** The top and bottom of the sky through the day, by hour. */
const skies: [hour: number, top: string, bottom: string][] = [
  [5, "#1c2750", "#6b5b8c"],
  [7, "#8db9ea", "#ffd0a6"],
  [10, "#9ed6fb", "#e9f6e2"],
  [16, "#9ed6fb", "#f3f3d6"],
  [19, "#5f64ad", "#ff9f70"],
  [21, "#0f1b33", "#2b3a57"],
  [23, "#0a1226", "#1c2740"],
];
function skyAt(hour: number) {
  const i = Math.max(1, skies.findIndex(([at]) => at >= hour));
  const [[from, ...before], [to, ...after]] = [skies[i - 1], skies[i]];
  const [top, bottom] = before.map((colour, end) => `color-mix(in oklab, ${colour}, ${after[end]} ${((hour - from) / (to - from)) * 100}%)`);
  return `linear-gradient(${top}, ${bottom})`;
}

type Props = { time: string; onPick: (time: string) => void; isOff: boolean; note?: string; children: React.ReactNode };

/** A time of day, picked by dragging the sun across the sky. Letting go picks it. The children go beside the time. */
export function TimeSky({ time: picked, onPick, isOff, note, children }: Props) {
  const [dragged, setDragged] = useState<number>();
  const half = dragged ?? Math.min(last, Math.max(first, toHalf(picked)));
  const [time, hour] = [dragged === undefined ? picked : toTime(half), half / 2];
  const isNight = hour >= 20 || hour < 6;

  function save(half: number) {
    if (toTime(half) !== picked) onPick(toTime(half));
    setDragged(undefined);
  }
  function under({ currentTarget, clientX }: PointerEvent) {
    const { left, width } = currentTarget.getBoundingClientRect();
    const part = (((clientX - left) / width) * 100 - edge) / (100 - 2 * edge);
    return Math.round(first + Math.min(1, Math.max(0, part)) * (last - first));
  }

  return (
    <>
      <div className={styles.top} data-off={isOff || undefined}>
        <strong>{nameTime(time)}</strong>
        {children}
      </div>
      <div
        className={styles.sky}
        style={{ background: skyAt(hour) }}
        data-night={isNight || undefined}
        inert={isOff}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragged(under(event));
        }}
        onPointerMove={(event) => dragged !== undefined && setDragged(under(event))}
        onPointerUp={(event) => dragged !== undefined && save(under(event))}
        onPointerCancel={() => setDragged(undefined)}
      >
        <i className={styles.stars} />
        <i className={styles.orb} style={{ left: `${across(half)}%`, top: `${58 - 38 * Math.sin((Math.PI * (half - first)) / (last - first))}%` }} />
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
          <path d="M0 14C14 2 30 2 46 12S80 24 100 8V40H0Z" />
          <path d="M0 24C22 14 40 14 60 20S88 24 100 19V40H0Z" />
        </svg>
        <div className={styles.mo}>
          <Mo mood={isOff || hour >= 22 || hour < 6.5 ? "asleep" : "awake"} />
        </div>
        {/* For the keyboard and VoiceOver. Fingers use the whole sky. */}
        <input
          type="range"
          aria-label="Time"
          aria-valuetext={nameTime(time)}
          min={first}
          max={last}
          value={half}
          onChange={(event) => save(event.target.valueAsNumber)}
        />
      </div>
      <div className={styles.hours} aria-hidden>
        {[6, 12, 18].map((at) => (
          <span key={at} style={{ left: `${across(at * 2)}%` }}>
            {at === 12 ? "Noon" : `${at % 12} ${at < 12 ? "AM" : "PM"}`}
          </span>
        ))}
      </div>
      <p className={styles.note} role="status">
        {note ?? `Next one ${clockIn().time < time ? "today" : "tomorrow"}, if something’s due or needs sorting.`}
      </p>
    </>
  );
}
