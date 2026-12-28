"use client";

import { type KeyboardEvent, type PointerEvent, useMemo, useRef, useState } from "react";
import { Arcade, Confetti, CountUp } from "./arcade";
import { feel } from "./feel";
import styles from "./games.module.css";
import { Paper, paperFor, Scenery } from "./paper";
import { ending, next, settle, take, useGames } from "./runs";
import { Mat, Scales } from "./scales";
import { distance, endOf, facing, type Line, lineFacing, lineThrough, type Point, scoreOf, shapeFor, split } from "./shapes";

const verdicts: [least: number, words: string][] = [
  [100, "Perfect balance!"],
  [98, "Barely a wobble"],
  [95, "Light as a feather"],
  [90, "Steady hand"],
  [80, "A little tippy"],
  [60, "Lopsided"],
  [0, "Clonk"],
];

/** What a sheet has to score. It creeps up each time you make it. */
const targetFor = (level: number) => Math.min(95, 80 + level);
const brilliant = 98;
const bonus = 1;

/** The cut just made. */
type Weighing = { seed: string; began: number; settled: boolean };

/** Cut a sheet in half with one line. Each has to beat a rising target, and a miss costs a life. */
export function Cut() {
  const run = useGames()?.runs.cut;
  const [aim, setAim] = useState<Line>();
  const [weighing, setWeighing] = useState<Weighing>();
  const seed = `${run?.id} ${run?.round}`;
  const shape = useMemo(() => shapeFor(seed), [seed]);
  if (!run) return <Arcade game="cut" backdrop={<Scenery />} />;

  const done = run.turn.line;
  const score = done && scoreOf(split(shape, done).share);
  const target = targetFor(run.level);
  const isFresh = weighing?.seed === seed;
  const playing = isFresh && !weighing.settled;
  const passed = score !== undefined && score >= target;
  const flawless = score !== undefined && score >= brilliant;
  // Nothing gives the result away while it's being weighed.
  const now = done && !playing ? settle(run, passed ? 0 : 1, passed ? 1 : 0, flawless, bonus) : { ...run, wonLife: false };
  const share = aim && split(shape, aim).share;
  const canCut = share !== undefined && share > 0 && share < 100;

  const react = (made: number) => feel(made >= brilliant ? "great" : made >= target ? "good" : "bad", run.level);
  function reveal() {
    if (!playing || score === undefined) return;
    setWeighing({ ...weighing, settled: true });
    react(score);
  }
  /** Not straight away, so tapping Cut twice can't miss it all. */
  function skip() {
    if (weighing && performance.now() - weighing.began > 450) reveal();
  }
  function cut() {
    if (!aim || !canCut || done) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setWeighing({ seed, began: performance.now(), settled: still });
    if (still) react(scoreOf(share));
    else feel("snip");
    take("cut", { line: aim });
    setAim(undefined);
  }

  const verdict = verdicts.find(([least]) => (score ?? 0) >= least)![1];
  const say = playing ? (
    <div key="weighing">
      <h2>Weighing…</h2>
    </div>
  ) : score !== undefined ? (
    <div key={seed} data-mood={flawless ? "great" : passed ? "good" : "bad"}>
      <strong>{isFresh ? <CountUp to={score} /> : score.toFixed(1)}</strong>
      <p className={styles.late}>
        {now.lives === 0
          ? `${now.score} balanced. ${ending(run, now.score, "You’re out of scissors")}`
          : !passed
            ? `Needed ${target}`
            : flawless
              ? now.wonLife
                ? "You won back your scissors"
                : `${verdict} +${bonus} bonus`
              : verdict}
      </p>
    </div>
  ) : (
    <div key={`${seed} aim`}>
      <h2>{run.round ? `Score ${target} or more` : `Halve the ${paperFor(seed).name} paper`}</h2>
      <p>{!aim ? "Swipe so both sides weigh the same" : canCut ? "Drag the line or its ends to fine-tune" : "That misses it"}</p>
    </div>
  );

  return (
    <Arcade
      game="cut"
      lives={now.lives}
      score={now.score}
      backdrop={<Scenery />}
      onPointerDown={playing ? skip : undefined}
      say={say}
      action={
        playing ? (
          <button key="skip" className={`${styles.go} ${styles.skip}`} onClick={skip}>
            Skip
          </button>
        ) : done ? (
          <button key="next" className={`${styles.go} ${styles.soon}`} onClick={() => next("cut", now, passed)}>
            {now.lives > 0 ? "Keep going" : "Try again"}
          </button>
        ) : (
          <button key="cut" className={styles.go} disabled={!canCut} onClick={cut}>
            {canCut ? "Cut" : "Swipe the paper first"}
          </button>
        )
      }
    >
      <div className={styles.table}>
        {done ? (
          <Scales key={seed} seed={seed} shape={shape} line={done} play={playing} onSettle={reveal} />
        ) : (
          <Board key={seed} seed={seed} shape={shape} aim={aim} setAim={setAim} onCut={cut} />
        )}
        {isFresh && !playing && flawless && <Confetti key={`${seed} yay`} after={0.9} />}
      </div>
    </Arcade>
  );
}

/** Sharp corners stay sharp, so what you see is what's measured. */
const path = (shape: Point[]) => `M${shape.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}Z`;
const ends = ([a, b]: Line) => {
  const [[x1, y1], [x2, y2]] = [endOf(a), endOf(b)];
  return { x1, y1, x2, y2 };
};

type Drag = { id: number; from: Point; line?: Line; grabbed?: 0 | 1 | "middle" };
type BoardProps = { seed: string; shape: Point[]; aim?: Line; setAim: (line: Line) => void; onCut: () => void };

/** Swipe to aim, adjust as much as you like. Letting go never cuts, so a slip can't cost a life. */
function Board({ seed, shape, aim, setAim, onCut }: BoardProps) {
  const drag = useRef<Drag>(undefined);

  const at = ({ currentTarget, clientX, clientY }: PointerEvent): Point => {
    const { left, top, width } = currentTarget.querySelector("svg")!.getBoundingClientRect();
    return [((clientX - left) / width) * 100 - 50, ((clientY - top) / width) * 100 - 50];
  };
  const far = ([ax, ay]: Point, [bx, by]: Point) => Math.hypot(ax - bx, ay - by);

  function start(event: PointerEvent) {
    if (drag.current || event.button) return; // A second finger.
    event.currentTarget.setPointerCapture(event.pointerId);
    const from = at(event);
    const [near, other] = aim ? aim.map((angle) => far(from, endOf(angle))) : [];
    const grabbed = !aim ? undefined : Math.min(near, other) < 12 ? (near < other ? 0 : 1) : Math.abs(distance(from, aim)) < 7 ? "middle" : undefined;
    drag.current = { id: event.pointerId, from, line: aim, grabbed };
    if (grabbed !== undefined) feel("tick");
  }

  function move(event: PointerEvent) {
    if (drag.current?.id !== event.pointerId) return;
    const to = at(event);
    const { from, line, grabbed } = drag.current;
    let aimed: Line | undefined;
    if (!line || grabbed === undefined) aimed = far(from, to) > 4 ? lineThrough(from, to) : undefined;
    else if (grabbed === "middle") {
      const { angle, away } = facing(line);
      aimed = lineFacing(angle, away + distance(to, line) - distance(from, line));
    } else {
      const turned = line[grabbed] + Math.atan2(to[1], to[0]) - Math.atan2(from[1], from[0]);
      aimed = grabbed ? [line[0], turned] : [turned, line[1]];
      if (Math.abs(facing(aimed).away) > 44) aimed = undefined; // The ends would meet.
    }
    if (aimed) setAim(aimed);
  }
  const drop = (event: PointerEvent) => {
    if (drag.current?.id === event.pointerId) drag.current = undefined;
  };

  function press(event: KeyboardEvent) {
    if (event.key === "Enter") onCut();
    const by = event.shiftKey ? 5 : 1;
    const [turned, moved] = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[event.key] ?? [];
    if (turned === undefined || moved === undefined) return;
    event.preventDefault();
    if (!aim) return setAim([-0.3, Math.PI + 0.3]);
    const { angle, away } = facing(aim);
    const down = Math.sin(angle) < 0 ? -1 : 1;
    setAim(lineFacing(angle + (turned * Math.PI) / 180, away + moved * down * 0.5) ?? aim);
  }

  return (
    // Wider than the board, because a swipe across the paper often starts outside it.
    <div className={styles.pad} onPointerDown={start} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}>
      <svg
        className={styles.board}
        viewBox="-50 -50 100 100"
        tabIndex={0}
        role="application"
        aria-label="The shape. Swipe across it to aim, or use the arrow keys, then Enter to cut."
        onKeyDown={press}
      >
        <Mat />
        <g className={styles.whole}>
          <Paper seed={seed} whole={path(shape)} piece={path(shape)} id="whole" />
        </g>
        {aim && (
          <g className={styles.aim}>
            <line {...ends(aim)} />
            {aim.map((angle, i) => {
              const [cx, cy] = endOf(angle);
              return <circle key={i} cx={cx} cy={cy} r={3.5} />;
            })}
          </g>
        )}
      </svg>
    </div>
  );
}
