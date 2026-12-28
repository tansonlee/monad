"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, useMemo, useRef, useState } from "react";
import { Arcade, Confetti } from "../arcade";
import { dealFor, dealPractice, type Event, inOrder, lives, nameYear, toPlace } from "../events";
import { feel } from "../feel";
import styles from "../games.module.css";
import { getSaved, save, streakOf, useSaved } from "../saved";

/** `lives` and `total` are from the deals before this one. */
type Run = { id: number; round: number; lives: number; total: number; placed: boolean[] };

/** Six events a day, then endless deals: lives carry over, and a flawless deal wins one back. */
export function Timeline() {
  const found = useSaved();
  const [run, setRun] = useState<Run>();
  const [at, setAt] = useState<number>(); // Where the card would go. Nothing while it's still waiting below.
  const { today, saved } = found ?? {};
  const seed = run && `run ${run.id} ${run.round}`;
  const hand = useMemo(() => (seed ? dealPractice(seed) : today ? dealFor(today) : []), [seed, today]);
  if (!saved || !today) return <Arcade at="/games/timeline" />;

  const placed = run?.placed ?? saved.timeline[today] ?? [];
  const right = placed.filter(Boolean).length;
  const left = (run?.lives ?? lives) - (placed.length - right);
  const over = left === 0 || placed.length === toPlace;
  const flawless = right === toPlace;
  const inARow = placed.length - 1 - placed.lastIndexOf(false);
  const total = (run?.total ?? 0) + right;
  const streak = streakOf(saved.timeline, today);
  const known = inOrder(hand.slice(0, placed.length + 1));
  const card = over ? undefined : hand[placed.length + 1];
  const last = placed.length > 0 ? hand[placed.length] : undefined;

  function place() {
    if (at === undefined || !card || !today) return;
    const order = known.toSpliced(at, 0, card);
    const isRight = inOrder(order).every((event, i) => event === order[i]);
    const next = [...placed, isRight];
    if (!isRight) feel("bad");
    else if (next.length === toPlace) feel("great");
    else feel("good", inARow);
    if (!run) save({ timeline: { ...getSaved().timeline, [today]: next } });
    else {
      setRun({ ...run, placed: next });
      if (isRight) save({ bestTimeline: Math.max(getSaved().bestTimeline, total + 1) });
    }
    setAt(undefined);
  }
  function deal() {
    setAt(undefined);
    setRun(
      run && left > 0
        ? { id: run.id, round: run.round + 1, lives: Math.min(lives, left + (flawless ? 1 : 0)), total, placed: [] }
        : { id: Math.random(), round: 0, lives, total: 0, placed: [] },
    );
  }

  const [title, detail] = over
    ? [
        run && left === 0 ? `${total} ${total === 1 ? "layer" : "layers"}` : `${right} of ${toPlace}`,
        left === 0 ? "Out of strawberries" : !flawless ? "The cake survived" : run && left < lives ? "Flawless! You win a strawberry back" : "Flawless! What a cake",
      ]
    : !last
      ? ["Bake a history cake", "Drag the layer up, or tap where it goes"]
      : placed.at(-1)
        ? [inARow > 1 ? `${inARow} in a row!` : "Right!", `${last.name}, ${nameYear(last.year)}`]
        : ["Burnt!", `${last.name}, ${nameYear(last.year)}`];
  return (
    <Arcade
      at="/games/timeline"
      mode={
        <span className={styles.lives} role="img" aria-label={`${left} of ${lives} lives left`}>
          {Array.from({ length: lives }, (_, i) => (
            <i key={`${i} ${i < left}`} data-lost={i >= left || undefined}>
              🍓
            </i>
          ))}
        </span>
      }
      stats={run ? `🍰 ${total} · 🏆 ${saved.bestTimeline}` : streak > 0 ? `Today · 🔥 ${streak} ${streak === 1 ? "day" : "days"}` : "Today’s six"}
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
      <Events key={seed ?? today} {...{ hand, placed, known, card, at, setAt, place, left }} />
      {over && left > 0 && <Confetti />}
    </Arcade>
  );
}

const rows = toPlace + 1;
const gap = 18; // Room for the plate, between the cake and the next layer.

type Props = {
  hand: Event[];
  placed: boolean[];
  known: Event[];
  card?: Event;
  at?: number;
  setAt: (at: number) => void;
  place: () => void;
  left: number;
};

/**
 * The timeline grows up from the next card, so everything is near your thumb. Letting go never places the card, so a
 * slip can't cost a life.
 */
function Events({ hand, placed, known, card, at, setAt, place, left }: Props) {
  const [top, setTop] = useState<number>(); // Where the card is while you drag it.
  const drag = useRef<{ id: number; from: number; grip: number; moved: boolean }>(undefined);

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
    if (!card || drag.current || event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { y, row } = measure(event);
    const onCard = (event.target as Element).closest("[data-card]")?.getBoundingClientRect();
    drag.current = { id: event.pointerId, from: y, grip: onCard ? event.clientY - onCard.top : row / 2, moved: false };
    if (onCard) go(at ?? known.length);
    // Tapping the top half of an event goes before it, and the bottom half after.
    else go(waiting ? limit(Math.round(y / row) - empty, known.length) : slotAt(y, row));
  }
  function move(event: PointerEvent) {
    if (drag.current?.id !== event.pointerId) return;
    const { y, row } = measure(event);
    if (!drag.current.moved && Math.abs(y - drag.current.from) < 5) return;
    drag.current.moved = true;
    const next = limit(y - drag.current.grip, row * (rows - 1) + gap);
    setTop(next);
    go(slotAt(next + row / 2, row));
  }
  function drop(event: PointerEvent) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = undefined;
    setTop(undefined);
  }
  function press(event: KeyboardEvent) {
    const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (event.key === "Enter") place();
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
      aria-label="Timeline, earliest at the top. Use the up and down arrow keys to move the card, then Enter to place it."
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={drop}
      onPointerCancel={drop}
      onKeyDown={press}
    >
      {placed.length === 0 && <p>Earliest at the top. Each mistake costs a strawberry.</p>}
      <span className="hidden" role="status">
        {at !== undefined && [beside(known[at - 1], "After"), beside(known[at], "Before")].filter(Boolean).join(". ")}
      </span>
      {/* What's left of your strawberries goes on top of a finished cake. */}
      {over && left > 0 && (
        <span className={styles.berries} aria-hidden>
          {"🍓".repeat(left)}
        </span>
      )}
      <i className={styles.plate} style={{ transform: `translateY(calc(var(--row) * ${waiting ? rows - 1 : rows} + ${waiting ? 0 : gap}px))` }} />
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
            data-card={isCard || undefined}
            data-dragged={(isCard && top !== undefined) || undefined}
            data-result={isCard ? undefined : result}
            style={{ "--at": empty + row, transform: `translateY(${isCard && top !== undefined ? `${top}px` : y})` } as CSSProperties}
          >
            <div>
              <b>{isCard ? "?" : nameYear(event.year)}</b>
              <span>
                <span aria-hidden>{event.icon}</span> {event.name}
              </span>
              <i aria-hidden>{isCard ? "↕" : result === "right" ? "✓" : result === "wrong" ? "✕" : ""}</i>
              {result === "wrong" && !isCard && <span className="hidden">Placed wrong</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
