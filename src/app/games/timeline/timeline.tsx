"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, useMemo, useRef, useState } from "react";
import { Arcade, Confetti, lifeOf } from "../arcade";
import { dealRound, type Event, inOrder, nameYear, timelineEvents, toPlace } from "../events";
import { feel } from "../feel";
import styles from "../games.module.css";
import { hints } from "../hints";
import { roadtripEvents } from "../roadtrip/events";
import { places } from "../roadtrip/places";
import { ending, next, settle, take, useGames } from "../runs";
import { Tile, Year } from "../tile";
import tiles from "../tile.module.css";
import { ages, Liftoff, type Scene, Scenery } from "./ages";

/** The same game with different events and looks. */
const games = {
  timeline: { events: timelineEvents, scenes: ages, title: "Through the ages", lost: "Your fires went out", won: "You relit a fire" },
  roadtrip: { events: roadtripEvents, scenes: places, title: "Across North America", lost: "You ran out of gas", won: "You filled up a tank" },
};
const stretches = [Infinity, 80, 55, 40, 30, 25];
const bonus = 3;

/** Six events to place in each deal, one at a time. Each mistake costs a life. */
export function Timeline({ game }: { game: keyof typeof games }) {
  const { events, scenes, title: name, lost, won } = games[game];
  const found = useGames();
  const [at, setAt] = useState<number>(); // Where the card would go. Nothing while it's still waiting below.
  const placedAt = useRef(0);
  const run = found?.runs[game];
  const [id, round] = [run?.id, run?.round ?? 0];
  const deal = useMemo(() => (id === undefined ? undefined : dealRound(events, String(id), round, toPlace + 1, stretches)), [events, id, round]);
  if (!run || !deal) return <Arcade game={game} />;

  const { hand, stretch } = deal;
  const placed = run.turn.placed ?? [];
  const right = placed.filter(Boolean).length;
  const flawless = right === toPlace;
  const now = settle(run, placed.length - right, right, flawless, bonus);
  const over = now.lives === 0 || placed.length === toPlace;
  const inARow = placed.length - 1 - placed.lastIndexOf(false);
  const known = inOrder(hand.slice(0, placed.length + 1));
  const card = over ? undefined : hand[placed.length + 1];
  const last = placed.length > 0 ? hand[placed.length] : undefined;

  function place(when: number) {
    if (!card || when - placedAt.current < 500) return; // Tapping twice can't place the next one too.
    placedAt.current = when;
    const slot = at ?? known.length;
    const order = known.toSpliced(slot, 0, card);
    const isRight = inOrder(order).every((event, i) => event === order[i]);
    const now = [...placed, isRight];
    if (!isRight) feel("bad");
    else if (right + 1 === toPlace) feel("launch");
    else feel("good", inARow);
    const [before, after] = [known[slot - 1]?.year ?? -Infinity, known[slot]?.year ?? Infinity];
    take(game, { placed: now, off: Math.max(before - card.year, card.year - after, 0) });
    setAt(undefined);
  }

  const [title, detail] = over
    ? now.lives === 0
      ? [`${now.score} placed`, ending(run, now.score, lost)]
      : flawless
        ? ["Flawless!", now.wonLife ? won : `We have lift-off. +${bonus} bonus`]
        : [`${right} of ${toPlace}`, "You made it through"]
    : !last
      ? round === 0
        ? [name, "Drag it into place, earliest at the top"]
        : [stretch, `Round ${round + 1}. A tighter stretch of history`]
      : placed.at(-1)
        ? [inARow > 1 ? `${inARow} in a row!` : "Right!", `${last.name}, ${nameYear(last.year)}`]
        : [`Out by ${run.turn.off} years`, `${last.name}, ${nameYear(last.year)}`];
  const mood = flawless ? "great" : placed.length === 0 ? undefined : (over ? now.lives > 0 : placed.at(-1)) ? "good" : "bad";
  return (
    <Arcade
      game={game}
      lives={now.lives}
      score={now.score}
      say={
        <div key={`${id} ${round} ${placed.length}`} data-mood={mood}>
          <h2>{title}</h2>
          <p>{detail}</p>
        </div>
      }
      action={
        over ? (
          <button
            key="next"
            className={`${styles.go} ${styles.soon}`}
            onClick={() => {
              setAt(undefined);
              next(game, now);
            }}
          >
            {now.lives > 0 ? "Keep going" : "Try again"}
          </button>
        ) : (
          <button key="place" className={styles.go} onClick={(event) => place(event.timeStamp)}>
            Place it
          </button>
        )
      }
    >
      <Events key={`${id} ${round}`} {...{ hand, placed, known, card, at, setAt, place, scenes }} launch={flawless}>
        {round === 0 && placed.length === 0 && <p>A mistake costs one {lifeOf(game)} · Tap a card for a hint</p>}
      </Events>
      {flawless && <Confetti after={1.2} />}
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
  place: (when: number) => void;
  scenes: Scene[];
  launch: boolean;
  children: React.ReactNode;
};

/**
 * The timeline grows up from the next card, so everything is near your thumb. Letting go never places the card, so a
 * slip can't cost a life.
 */
function Events({ hand, placed, known, card, at, setAt, place, scenes, launch, children }: Props) {
  const [top, setTop] = useState<number>(); // Where the card is while you drag it.
  const [open, setOpen] = useState<string>(); // The event whose hint is showing.
  const drag = useRef<{ id: number; from: number; grip: number; moved: boolean; tapped?: string }>(undefined);

  const over = !card;
  const shown = over ? inOrder(hand) : known.toSpliced(at ?? known.length, 0, card);
  const empty = rows - shown.length;
  const waiting = !over && at === undefined;

  const limit = (value: number, most: number, least = 0) => Math.min(most, Math.max(least, value));
  function measure({ currentTarget, clientY }: PointerEvent) {
    const box = currentTarget.getBoundingClientRect();
    return { y: clientY - box.top, row: (box.height - gap) / rows };
  }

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
    // No higher than the first place it could go, because the scenery above isn't part of the timeline.
    const next = limit(y - drag.current.grip, row * (rows - 1) + gap, row * empty);
    setTop(next);
    go(limit(Math.floor((next + row / 2 - gap) / row) - empty, known.length));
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
    if (event.key === "Enter") place(event.timeStamp);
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
      {children}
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
        const held = isCard && top !== undefined;
        const result = isCard || i === 0 ? undefined : i > placed.length ? "missed" : placed[i - 1] ? "right" : "wrong";
        const y = `calc(var(--row) * ${empty + row} + ${waiting && !isCard ? 0 : gap}px)`;
        return (
          <div
            key={event.name}
            className={tiles.slot}
            data-name={event.name}
            data-card={isCard || undefined}
            data-loose={isCard || undefined}
            data-held={held || undefined}
            data-result={result}
            style={{ "--n": i > placed.length + 1 ? i - placed.length : 0, transform: `translateY(${held ? `${top}px` : y})` } as CSSProperties}
          >
            <div>
              <Tile event={event} hinting={open === event.name}>
                {!isCard && <Year event={event} mark={result && { right: "✓", wrong: "✕", missed: "" }[result]} />}
              </Tile>
            </div>
          </div>
        );
      })}
      {launch && <Liftoff />}
    </div>
  );
}
