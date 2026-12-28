"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { Arcade, Confetti } from "../arcade";
import { inOrder, toPlace } from "../events";
import { feel } from "../feel";
import shared from "../games.module.css";
import { ending, next, settle, take, useGames } from "../runs";
import { Tile, Year } from "../tile";
import tiles from "../tile.module.css";
import { dealDucks, inARow } from "./deal";
import styles from "./ducks.module.css";

const head = 40; // Room for the mother duck, above the first row.
const bonus = 3;

/** Six events to sort, checked all at once. A row that isn't perfect costs a life. */
export function Ducks() {
  const run = useGames()?.runs.ducks;
  const [step, setStep] = useState<number>(); // How many have been checked, while that's happening.
  const [open, setOpen] = useState<string>(); // The event whose hint is showing.
  const [held, setHeld] = useState<{ name: string; top: number }>();
  const drag = useRef<{ id: number; from: number; grip: number; name: string; moved: boolean }>(undefined);
  const timers = useRef<number[]>([]);
  const began = useRef(0);

  function finish() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setStep(undefined);
  }
  useEffect(() => finish, []); // Leaving the page skips to the result.

  const [id, round] = [run?.id, run?.round ?? 0];
  const deal = useMemo(() => (id === undefined ? undefined : dealDucks(String(id), round)), [id, round]);
  if (!run || !deal) return <Arcade game="ducks" />;

  const { hand, stretch } = deal;
  const { order = hand.map(({ name }) => name), checked } = run.turn;
  const answer = inOrder(hand).map(({ name }) => name);
  const marks = inARow(order, answer);
  const right = marks.filter(Boolean).length;
  const perfect = right === toPlace;
  const checking = step !== undefined;
  const over = checked && !checking;
  const now = over ? settle(run, perfect ? 0 : 1, right, perfect, bonus) : { ...run, wonLife: false };
  const shown = over ? answer : order; // Once checked, they swim to their right places.

  function check(when: number) {
    if (checked || !run?.turn.order) return;
    setOpen(undefined);
    take("ducks", { order, checked: true });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return feel(perfect ? "great" : "plop");
    began.current = when;
    setStep(0);
    timers.current = marks.map((isRight, i) =>
      window.setTimeout(() => {
        setStep(i + 1);
        feel(isRight ? "quack" : "plop", marks.slice(0, i).filter(Boolean).length);
      }, 350 + i * 420),
    );
    timers.current.push(
      window.setTimeout(() => {
        finish();
        if (perfect) feel("great");
      }, 850 + toPlace * 420),
    );
  }
  /** Not straight away, so tapping Check twice can't miss it all. */
  function skip(when: number) {
    if (when - began.current > 450) finish();
  }

  function put(name: string, slot: number) {
    if (checked || slot === order.indexOf(name)) return;
    feel("tick");
    take("ducks", { order: order.filter((other) => other !== name).toSpliced(slot, 0, name) });
  }
  function flip(name: string) {
    feel("tick");
    setOpen(open === name ? undefined : name);
  }
  const limit = (value: number, most: number) => Math.min(most, Math.max(0, value));

  function start(event: PointerEvent) {
    const tile = (event.target as Element).closest<HTMLElement>("[data-name]");
    if (!tile || drag.current || event.button || checking) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const grip = event.clientY - tile.getBoundingClientRect().top;
    drag.current = { id: event.pointerId, from: event.clientY, grip, name: tile.dataset.name!, moved: false };
  }
  function move({ currentTarget, clientY, pointerId }: PointerEvent) {
    const now = drag.current;
    if (now?.id !== pointerId || (!now.moved && Math.abs(clientY - now.from) < 5)) return;
    now.moved = true;
    if (checked) return;
    setOpen(undefined);
    const box = currentTarget.getBoundingClientRect();
    const row = (box.height - head) / toPlace;
    const top = limit(clientY - box.top - head - now.grip, row * (toPlace - 1));
    setHeld({ name: now.name, top });
    put(now.name, Math.round(top / row));
  }
  function drop({ pointerId, type }: PointerEvent) {
    const now = drag.current;
    if (now?.id !== pointerId) return;
    drag.current = undefined;
    setHeld(undefined);
    if (!now.moved && type === "pointerup") flip(now.name);
  }
  function press(event: KeyboardEvent, name: string) {
    const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (by) put(name, limit(order.indexOf(name) + by, toPlace - 1));
    else if (event.key === " " || event.key === "Enter") flip(name);
    else return;
    event.preventDefault();
  }

  const [title, detail] = checking
    ? ["Quack, quack…", ""]
    : !over
      ? round === 0
        ? ["Get your ducks in a row", "Drag to sort them, earliest at the top"]
        : [stretch, `Round ${round + 1}. Earliest at the top`]
      : now.lives === 0
        ? [`${now.score} ducks in a row`, ending(run, now.score, "You ran out of bread")]
        : perfect
          ? ["All in a row!", now.wonLife ? "You won back a slice of bread" : `Quacking good. +${bonus} bonus`]
          : [`${right} of ${toPlace} in a row`, right === toPlace - 1 ? "So close! Just one out of place" : "Here’s the right order"];
  return (
    <Arcade
      game="ducks"
      lives={now.lives}
      score={now.score}
      say={
        <div key={title} data-mood={!over ? undefined : perfect ? "great" : now.lives > 0 && right > 3 ? "good" : "bad"}>
          <h2>{title}</h2>
          <p>{detail}</p>
        </div>
      }
      action={
        checking ? (
          <button key="skip" className={`${shared.go} ${shared.skip}`} onClick={(event) => skip(event.timeStamp)}>
            Skip
          </button>
        ) : over ? (
          <button
            key="next"
            className={`${shared.go} ${shared.soon}`}
            onClick={() => {
              setOpen(undefined);
              next("ducks", now);
            }}
          >
            {now.lives > 0 ? "Keep going" : "Try again"}
          </button>
        ) : (
          <button key="check" className={shared.go} disabled={!run.turn.order} onClick={(event) => check(event.timeStamp)}>
            {run.turn.order ? "Check" : "Move a duck first"}
          </button>
        )
      }
    >
      <div
        className={styles.row}
        data-done={(over && perfect) || undefined}
        style={{ "--rows": toPlace, "--head": `${head}px` } as CSSProperties}
        role="list"
        aria-label="Earliest at the top. Use the up and down arrow keys to move an event, and Space for a hint."
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={drop}
      >
        <Pond />
        {round === 0 && !checked && <p>Tap one for a hint</p>}
        {/* Always in the order they were dealt, so they can glide to their places. */}
        {hand.map((event, i) => {
          const { name } = event;
          const at = shown.indexOf(name);
          const place = order.indexOf(name);
          const known = checked && (step === undefined || place < step);
          const by = answer.indexOf(name) - place;
          const top = held?.name === name ? `${held.top}px` : `calc(var(--row) * ${at})`;
          return (
            <div
              key={`${id} ${round} ${name}`}
              role="listitem"
              className={tiles.slot}
              data-name={name}
              data-loose={!checked || undefined}
              data-held={held?.name === name || undefined}
              data-result={!known ? undefined : marks[place] ? "right" : over ? "moved" : "wrong"}
              style={{ "--n": i, "--at": at, transform: `translateY(${top})` } as CSSProperties}
            >
              <div tabIndex={0} onKeyDown={(event) => press(event, name)} aria-label={`${at + 1}. ${name}`}>
                <Tile event={event} hinting={open === name} lead={<Duckling />}>
                  {known && <Year event={event} mark={marks[place] ? "✓" : over && by ? `${by < 0 ? "↑" : "↓"}${Math.abs(by)}` : "✕"} />}
                </Tile>
              </div>
            </div>
          );
        })}
      </div>
      {over && perfect && <Confetti after={0.1} />}
    </Arcade>
  );
}

/** Its feet are under the water, until it tips over. */
function Duckling() {
  return (
    <svg className={styles.duckling} viewBox="0 0 44 40" aria-hidden>
      <g>
        <path d="M17 32l-2 7h7M25 32l-2 7h7" stroke="#f58a1f" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 19q5 3 12 2 3-3 5-5a9 9 0 1 1 14 2q3 14-13 15Q6 33 5 19Z" fill="#ffd23e" />
        <path d="M13 24q6-3 12 0-3 6-8 5-4-1-4-5Z" fill="#f5b51e" />
        <path d="M37 9l6 2q0 3-6 3Z" fill="#f58a1f" />
        <circle cx={32} cy={10} r={1.7} fill="#3b2508" />
      </g>
      <path d="M0 31q5.5-4 11 0t11 0 11 0 11 0V40H0Z" fill="#7fd3d6" />
      <path d="M0 31q5.5-4 11 0t11 0 11 0 11 0" fill="none" stroke="#fff" strokeWidth={1.5} />
    </svg>
  );
}

/** Hills, reeds and the mother duck above the water, and lily pads on it. */
function Pond() {
  const reed = (x: number, tall: number) => (
    <g key={x}>
      <path d={`M${x} 72Q${x + 2} ${72 - tall / 2} ${x} ${72 - tall}`} stroke="#4d8f45" strokeWidth={3} fill="none" />
      <path d={`M${x} ${72 - tall}v14`} stroke="#8a5a33" strokeWidth={7} strokeLinecap="round" />
    </g>
  );
  return (
    <div className={styles.pond} aria-hidden>
      <svg className={styles.bank} viewBox="0 0 402 72">
        <path d="M-900 72V44Q-700 20-480 40T-100 34 120 40 300 30 500 38 900 26 1300 44V72Z" fill="#a9d977" />
        <path d="M-900 72V58Q-600 44-300 56T60 52 260 58 500 50 900 58 1300 52V72Z" fill="#7dc063" />
        {[reed(14, 46), reed(26, 34), reed(38, 52), reed(388, 40)]}
        <g className={styles.mother}>
          <path d="M282 47q10 6 24 4 7-6 9-12-2-15 11-17 13 0 13 13 0 6-4 11 6 24-24 26-29 0-29-25Z" fill="#fff" />
          <path d="M298 55q12-6 23 0-5 11-14 10-8-2-9-10Z" fill="#dfe8ee" />
          <path d="M338 32l12 4q-1 5-12 4Z" fill="#f58a1f" />
          <circle cx={330} cy={33} r={2.4} fill="#2b2b33" />
          <path d="M316 21q3-9 9-4 7-4 8 5-8 5-17-1Z" fill="#ff7f9f" />
        </g>
        <path d="M-900 68H1300V74H-900Z" fill="#5cc3c9" />
      </svg>
      {[0, 1, 2, 3].map((i) => (
        <svg key={i} className={styles.lily} data-at={i} viewBox="0 0 60 40">
          <path d="M30 20 58 14A29 17 0 1 1 48 6Z" fill="#4fae6a" />
          <path d="M30 20 58 14A29 17 0 0 1 4 28Z" fill="#3f9a5b" />
          {i % 2 === 0 && <path d="M22 20q-6-8 0-12 4 2 5 6 0-8 5-9 4 3 2 9 4-4 8-2 1 7-7 9Z" fill="#ffb3cd" />}
        </svg>
      ))}
    </div>
  );
}
