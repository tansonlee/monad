"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { Arcade, Confetti } from "../arcade";
import { inOrder, lives, nameYear, toPlace } from "../events";
import { feel } from "../feel";
import shared from "../games.module.css";
import { hints } from "../hints";
import { getSaved, save, useSaved } from "../saved";
import { ducksFor, ducksPractice } from "./deal";
import styles from "./ducks.module.css";

/** `lives` and `total` are from the rows before this one. */
type Run = { id: number; round: number; lives: number; total: number; order?: string[] };

const head = 40; // Room for the mother duck, above the first row.

/** Six events a day to sort, checked all at once. Then endless rows: one that isn't perfect costs a slice of bread. */
export function Ducks() {
  const found = useSaved();
  const [run, setRun] = useState<Run>();
  const [sorted, setSorted] = useState<{ seed: string; names: string[] }>(); // How you have them so far.
  const [step, setStep] = useState<number>(); // How many have been checked, while that's happening.
  const [open, setOpen] = useState<string>(); // The event whose hint is showing.
  const [held, setHeld] = useState<{ name: string; top: number }>();
  const drag = useRef<{ id: number; from: number; grip: number; name: string; moved: boolean }>(undefined);
  const timers = useRef<number[]>([]);

  function finish() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setStep(undefined);
  }
  useEffect(() => finish, []); // Leaving the page skips to the result.

  const { today, saved } = found ?? {};
  const seed = run ? `${run.id} ${run.round}` : today;
  const hand = useMemo(() => (!seed ? [] : run ? ducksPractice(seed) : ducksFor(seed)), [run, seed]);
  if (!saved || !today || !seed) return <Arcade at="/games/ducks" />;

  const checked = run ? run.order : saved.ducks[today];
  const moved = sorted?.seed === seed;
  const order = checked ?? (moved ? sorted.names : hand.map(({ name }) => name));
  const answer = inOrder(hand).map(({ name }) => name);
  const marks = order.map((name, i) => name === answer[i]);
  const right = marks.filter(Boolean).length;
  const perfect = right === toPlace;
  const checking = step !== undefined;
  const over = checked && !checking;
  const left = (run?.lives ?? lives) - (checked && !perfect ? 1 : 0);
  const total = (run?.total ?? 0) + (over ? right : 0);
  const best = saved.best.ducks ?? 0;
  const shown = over ? answer : order; // Once checked, they swim to their right places.

  function check() {
    if (checked || !moved || !today) return;
    setOpen(undefined);
    if (run) setRun({ ...run, order });
    else save({ ducks: { ...getSaved().ducks, [today]: order } });
    if (run) save({ best: { ...getSaved().best, ducks: Math.max(best, run.total + right) } });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return feel(perfect ? "great" : "plop");
    setStep(0);
    timers.current = marks.map((isRight, i) =>
      window.setTimeout(() => {
        setStep(i + 1);
        feel(isRight ? "quack" : "plop", marks.slice(0, i).filter(Boolean).length);
      }, 350 + i * 450),
    );
    timers.current.push(
      window.setTimeout(() => {
        finish();
        if (perfect) feel("great");
      }, 700 + toPlace * 450),
    );
  }
  function deal() {
    setOpen(undefined);
    setRun(
      run && left > 0
        ? { id: run.id, round: run.round + 1, lives: Math.min(lives, left + (perfect ? 1 : 0)), total, order: undefined }
        : { id: Math.random(), round: 0, lives, total: 0 },
    );
  }

  function put(name: string, slot: number) {
    if (!seed || checked || slot === order.indexOf(name)) return;
    feel("tick");
    setSorted({ seed, names: order.filter((other) => other !== name).toSpliced(slot, 0, name) });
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
      ? ["Get your ducks in a row", "Drag to sort them, earliest at the top"]
      : left === 0
        ? [`${total} ${total === 1 ? "duck" : "ducks"} in place`, "You ran out of bread"]
        : perfect
          ? ["All in a row!", run && left < lives ? "You won back a slice of bread" : "Every duck in the right place"]
          : [`${right} of ${toPlace} in place`, "Here’s the right order"];
  return (
    <Arcade
      at="/games/ducks"
      mode={
        run ? (
          <span className={shared.lives} role="img" aria-label={`${checking ? run.lives : left} of ${lives} lives left`}>
            {Array.from({ length: lives }, (_, i) => {
              const lost = i >= (checking ? run.lives : left);
              return (
                <i key={`${i} ${lost}`} data-lost={lost || undefined}>
                  🍞
                </i>
              );
            })}
          </span>
        ) : (
          "Today’s six"
        )
      }
      stats={run && `🐥 ${total} · 🏆 ${checking ? Math.min(best, run.total) : best}`}
      say={
        <div key={title} data-mood={!over ? undefined : left > 0 && right > 2 ? "good" : "bad"}>
          <h2>{title}</h2>
          <p>{detail}</p>
        </div>
      }
      action={
        checking ? (
          <button key="skip" className={`${shared.go} ${shared.skip}`} onClick={finish}>
            Skip
          </button>
        ) : over ? (
          <>
            <button key="deal" className={`${shared.go} ${shared.soon}`} onClick={deal}>
              {!run ? "Play endless" : left > 0 ? "Keep going" : "Try again"}
            </button>
            {run && left === 0 && (
              <button className={shared.back} onClick={() => setRun(undefined)}>
                See today’s
              </button>
            )}
          </>
        ) : (
          <button key="check" className={shared.go} disabled={!moved} onClick={check}>
            Check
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
        {!checked && <p>Tap one for a hint</p>}
        {/* Always in the order they were dealt, so they can glide to their places. */}
        {hand.map(({ name, icon, year }) => {
          const at = shown.indexOf(name);
          const place = order.indexOf(name);
          const known = checked && (step === undefined || place < step);
          const top = held?.name === name ? `${held.top}px` : `calc(var(--row) * ${at})`;
          return (
            <div
              key={name}
              role="listitem"
              className={styles.tile}
              data-name={name}
              data-held={held?.name === name || undefined}
              data-result={known ? (marks[place] ? "right" : "wrong") : undefined}
              style={{ "--at": at, transform: `translateY(${top})` } as CSSProperties}
            >
              <div tabIndex={0} onKeyDown={(event) => press(event, name)} aria-label={`${at + 1}. ${name}`}>
                <Duckling />
                {open === name ? (
                  <em key="hint" role="status">
                    {hints[name]}
                  </em>
                ) : (
                  <span key="name">
                    <span aria-hidden>{icon}</span> {name}
                  </span>
                )}
                {known ? (
                  <b key="year">
                    {nameYear(year)}
                    <small>{marks[place] ? "✓" : "✕"}</small>
                    <span className="hidden">{marks[place] ? "Right place" : "Wrong place"}</span>
                  </b>
                ) : (
                  <i key="grip" aria-hidden />
                )}
              </div>
            </div>
          );
        })}
      </div>
      {over && perfect && <Confetti />}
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
