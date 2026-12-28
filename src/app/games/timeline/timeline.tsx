"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, useMemo, useRef, useState } from "react";
import { Arcade, Confetti } from "../arcade";
import { dealFor, dealPractice, type Event, inOrder, lives, nameYear, timelineEvents, toPlace } from "../events";
import { feel } from "../feel";
import styles from "../games.module.css";
import { hints } from "../hints";
import { roadtripEvents } from "../roadtrip/events";
import { places } from "../roadtrip/places";
import { getSaved, save, useSaved } from "../saved";
import { ages, type Scene, Scenery } from "./ages";

/** The same game with different events and looks. */
const games = {
  timeline: {
    at: "/games/timeline",
    events: timelineEvents,
    scenes: ages,
    life: "🔥",
    title: "Through the ages",
    rule: "Each mistake puts out a fire.",
    lost: "Your fires went out",
    won: "You relit a fire",
  },
  roadtrip: {
    at: "/games/roadtrip",
    events: roadtripEvents,
    scenes: places,
    life: "⛽",
    title: "Across North America",
    rule: "Each mistake costs a tank.",
    lost: "You ran out of gas",
    won: "You filled up a tank",
  },
} as const;

/** `lives` and `total` are from the deals before this one. */
type Run = { id: number; round: number; lives: number; total: number; placed: boolean[] };

/** Six events a day, then endless deals: lives carry over, and a flawless deal wins one back. */
export function Timeline({ game }: { game: keyof typeof games }) {
  const { at: href, events, scenes, life, title: name, rule, lost, won } = games[game];
  const found = useSaved();
  const [run, setRun] = useState<Run>();
  const [at, setAt] = useState<number>(); // Where the card would go. Nothing while it's still waiting below.
  const [off, setOff] = useState(0); // How many years out the last one was.
  const { today, saved } = found ?? {};
  const seed = run && `run ${run.id} ${run.round}`;
  const hand = useMemo(() => (seed ? dealPractice(events, seed) : today ? dealFor(events, today) : []), [events, seed, today]);
  if (!saved || !today) return <Arcade at={href} />;

  const placed = run?.placed ?? saved.placed[`${game} ${today}`] ?? [];
  const right = placed.filter(Boolean).length;
  const left = (run?.lives ?? lives) - (placed.length - right);
  const over = left === 0 || placed.length === toPlace;
  const flawless = right === toPlace;
  const inARow = placed.length - 1 - placed.lastIndexOf(false);
  const best = saved.best[game] ?? 0;
  const total = (run?.total ?? 0) + right;
  const known = inOrder(hand.slice(0, placed.length + 1));
  const card = over ? undefined : hand[placed.length + 1];
  const last = placed.length > 0 ? hand[placed.length] : undefined;

  function place() {
    if (at === undefined || !card || !today) return;
    const order = known.toSpliced(at, 0, card);
    const isRight = inOrder(order).every((event, i) => event === order[i]);
    const next = [...placed, isRight];
    const [before, after] = [known[at - 1]?.year ?? -Infinity, known[at]?.year ?? Infinity];
    setOff(Math.max(before - card.year, card.year - after, 0));
    if (!isRight) feel("bad");
    else if (right + 1 === toPlace) feel("launch");
    else if (next.length === toPlace) feel("great");
    else feel("good", inARow);
    if (!run) save({ placed: { ...getSaved().placed, [`${game} ${today}`]: next } });
    else {
      setRun({ ...run, placed: next });
      if (isRight) save({ best: { ...getSaved().best, [game]: Math.max(best, total + 1) } });
    }
    setAt(undefined);
  }
  function deal() {
    setAt(undefined);
    setOff(0);
    setRun(
      run && left > 0
        ? { id: run.id, round: run.round + 1, lives: Math.min(lives, left + (flawless ? 1 : 0)), total, placed: [] }
        : { id: Math.random(), round: 0, lives, total: 0, placed: [] },
    );
  }

  const [title, detail] = over
    ? [
        run && left === 0 ? `${total} placed` : `${right} of ${toPlace}`,
        left === 0 ? lost : !flawless ? "You made it through" : run && left < lives ? `Flawless! ${won}` : "Flawless! We have lift-off",
      ]
    : !last
      ? [name, "Drag it into place, earliest at the top"]
      : placed.at(-1)
        ? [inARow > 1 ? `${inARow} in a row!` : "Right!", `${last.name}, ${nameYear(last.year)}`]
        : [off ? `Out by ${off} years` : "Not quite", `${last.name}, ${nameYear(last.year)}`];
  return (
    <Arcade
      at={href}
      mode={
        <span className={styles.lives} role="img" aria-label={`${left} of ${lives} lives left`}>
          {Array.from({ length: lives }, (_, i) => (
            <i key={`${i} ${i < left}`} data-lost={i >= left || undefined}>
              {life}
            </i>
          ))}
        </span>
      }
      stats={run ? `${total} placed · 🏆 ${best}` : "Today’s six"}
      say={
        <div key={`${seed} ${placed.length}`} data-mood={placed.length === 0 ? undefined : (over ? left > 0 : placed.at(-1)) ? "good" : "bad"}>
          <h2>{title}</h2>
          <p>{detail}</p>
        </div>
      }
      action={
        over ? (
          <>
            <button key="deal" className={`${styles.go} ${styles.soon}`} onClick={deal}>
              {!run ? "Play endless" : left > 0 ? "Keep going" : "Try again"}
            </button>
            {run && left === 0 && (
              <button className={styles.back} onClick={() => setRun(undefined)}>
                See today’s
              </button>
            )}
          </>
        ) : (
          <button key="place" className={styles.go} disabled={at === undefined} onClick={place}>
            Place it
          </button>
        )
      }
    >
      <Events key={seed ?? today} {...{ hand, placed, known, card, at, setAt, place, scenes, rule }} launch={flawless} />
      {over && left > 0 && <Confetti />}
    </Arcade>
  );
}

const rows = toPlace + 1;
const gap = 10; // Between the timeline and the next card, before you've moved it.

type Props = {
  hand: Event[];
  placed: boolean[];
  known: Event[];
  card?: Event;
  at?: number;
  setAt: (at: number) => void;
  place: () => void;
  scenes: Scene[];
  rule: string;
  launch: boolean;
};

/**
 * The timeline grows up from the next card, so everything is near your thumb. Letting go never places the card, so a
 * slip can't cost a life.
 */
function Events({ hand, placed, known, card, at, setAt, place, scenes, rule, launch }: Props) {
  const [top, setTop] = useState<number>(); // Where the card is while you drag it.
  const [open, setOpen] = useState<string>(); // The event whose hint is showing.
  const drag = useRef<{ id: number; from: number; grip: number; moved: boolean; tapped?: string }>(undefined);

  const over = !card;
  const shown = over ? inOrder(hand) : known.toSpliced(at ?? known.length, 0, card);
  const empty = rows - shown.length;
  const waiting = !over && at === undefined;

  const limit = (value: number, most: number) => Math.min(most, Math.max(0, value));
  function measure({ currentTarget, clientY }: PointerEvent) {
    const box = currentTarget.getBoundingClientRect();
    return { y: clientY - box.top, row: (box.height - gap) / rows };
  }
  const slotAt = (y: number, row: number) => limit(Math.floor((y - gap) / row) - empty, known.length);

  function go(slot: number) {
    if (slot !== at) feel("tick");
    setAt(slot);
  }

  function start(event: PointerEvent) {
    if (drag.current || event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { y, row } = measure(event);
    const tile = (event.target as Element).closest<HTMLElement>("[data-name]");
    const grip = tile && "card" in tile.dataset ? event.clientY - tile.getBoundingClientRect().top : row / 2;
    drag.current = { id: event.pointerId, from: y, grip, moved: false, tapped: tile?.dataset.name };
  }
  function move(event: PointerEvent) {
    if (drag.current?.id !== event.pointerId) return;
    const { y, row } = measure(event);
    if (!drag.current.moved && Math.abs(y - drag.current.from) < 5) return;
    drag.current.moved = true;
    if (!card) return;
    setOpen(undefined);
    const next = limit(y - drag.current.grip, row * (rows - 1) + gap);
    setTop(next);
    go(slotAt(next + row / 2, row));
  }
  function drop(event: PointerEvent) {
    if (drag.current?.id !== event.pointerId) return;
    const { moved, tapped } = drag.current;
    drag.current = undefined;
    setTop(undefined);
    if (!moved && tapped && event.type === "pointerup") flip(tapped);
  }
  function flip(name: string) {
    feel("tick");
    setOpen(open === name ? undefined : name);
  }
  function press(event: KeyboardEvent) {
    const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (event.key === "Enter") place();
    if (event.key === " " && card) {
      event.preventDefault();
      flip(card.name);
    }
    if (!by || !card) return;
    event.preventDefault();
    go(limit((at ?? known.length) + (at === undefined ? 0 : by), known.length));
  }
  const beside = (event: Event | undefined, word: string) => event && `${word} ${event.name}, ${nameYear(event.year)}`;
  return (
    <div
      className={styles.events}
      style={{ "--rows": rows, "--gap": `${gap}px` } as CSSProperties}
      tabIndex={over ? undefined : 0}
      role={over ? "group" : "application"}
      aria-label="Timeline, earliest at the top. Use the up and down arrow keys to move the card, then Enter to place it. Press Space for a hint."
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={drop}
      onPointerCancel={drop}
      onKeyDown={press}
    >
      <Scenery {...{ scenes, launch }} />
      {placed.length === 0 && <p>{rule} Tap a tile for a hint.</p>}
      <span className="hidden" role="status">
        {at !== undefined && [beside(known[at - 1], "After"), beside(known[at], "Before")].filter(Boolean).join(". ")}
      </span>
      <span className="hidden" role="status">
        {open && hints[open]}
      </span>
      {/* Always in the order they were dealt, so they can glide to their places. */}
      {hand.map((event, i) => {
        const row = shown.indexOf(event);
        if (row < 0) return null;
        const isCard = event === card;
        const result = i === 0 ? "given" : i > placed.length ? "missed" : placed[i - 1] ? "right" : "wrong";
        const y = `calc(var(--row) * ${empty + row} + ${waiting && !isCard ? 0 : gap}px)`;
        return (
          <div
            key={event.name}
            className={styles.event}
            data-name={event.name}
            data-card={isCard || undefined}
            data-dragged={(isCard && top !== undefined) || undefined}
            data-result={isCard ? undefined : result}
            style={{ transform: `translateY(${isCard && top !== undefined ? `${top}px` : y})` }}
          >
            <div>
              <b>{isCard ? "?" : nameYear(event.year)}</b>
              {open === event.name ? (
                <em key="hint">{hints[event.name]}</em>
              ) : (
                <span key="name">
                  <span aria-hidden>{event.icon}</span> {event.name}
                </span>
              )}
              <i aria-hidden>{isCard ? "↕" : result === "right" ? "✓" : result === "wrong" ? "✕" : ""}</i>
              {result === "wrong" && !isCard && <span className="hidden">Placed wrong</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
