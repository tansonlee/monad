"use client";

import { type KeyboardEvent, type PointerEvent, useMemo, useRef, useState } from "react";
import { Arcade, Confetti, CountUp } from "./arcade";
import { feel } from "./feel";
import styles from "./games.module.css";
import { Paper, paperFor, Scenery } from "./paper";
import { getSaved, save, streakOf, useSaved } from "./saved";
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

/** What an endless run asks for. It gets harder until it's nearly perfect. */
const targetFor = (round: number) => Math.min(97, 80 + round * 2);

type Run = { id: number; round: number; line?: Line };
/** The cut just made. `best` is from before it, so nothing gives the result away while it's being weighed. */
type Weighing = { seed: string; began: number; best: number; settled: boolean };

/** One shape a day, then endless ones: each has to beat a rising target. */
export function Cut() {
  const found = useSaved();
  const [run, setRun] = useState<Run>();
  const [aim, setAim] = useState<Line>();
  const [weighing, setWeighing] = useState<Weighing>();
  const { today = "", saved } = found ?? {};
  const seed = run ? `run ${run.id} ${run.round}` : `cut ${today}`;
  const shape = useMemo(() => shapeFor(seed), [seed]);
  if (!saved) return <Arcade at="/games" backdrop={<Scenery />} />;

  const done = run ? run.line : saved.cut[today];
  const score = done && scoreOf(split(shape, done).share);
  const target = run && targetFor(run.round);
  const passed = score !== undefined && (target === undefined || score >= target);
  const isFresh = weighing?.seed === seed;
  const playing = isFresh && !weighing.settled;
  const share = aim && split(shape, aim).share;
  const canCut = share !== undefined && share > 0 && share < 100;
  const streak = streakOf(saved.cut, today);

  function react(made: number) {
    if (made >= 95) feel("great");
    else if (made < (target ?? 80)) feel("bad");
    else feel("good", run?.round);
  }
  function settle() {
    if (!playing || score === undefined) return;
    setWeighing({ ...weighing, settled: true });
    react(score);
  }
  /** Not straight away, so tapping Cut twice can't miss it all. */
  function skip() {
    if (weighing && performance.now() - weighing.began > 450) settle();
  }
  function cut() {
    if (!aim || !canCut || done) return;
    const made = scoreOf(share);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setWeighing({ seed, began: performance.now(), best: getSaved().bestCut, settled: still });
    if (still) react(made);
    else feel("snip");
    if (!run) save({ cut: { ...getSaved().cut, [today]: aim } });
    else {
      setRun({ ...run, line: aim });
      if (made >= target!) save({ bestCut: Math.max(getSaved().bestCut, run.round + 1) });
    }
    setAim(undefined);
  }
  function next() {
    setAim(undefined);
    setRun(run && passed ? { id: run.id, round: run.round + 1 } : { id: Math.random(), round: 0 });
  }

  const say =
    playing ? (
      <div key="weighing">
        <h2>Weighing…</h2>
      </div>
    ) : score !== undefined ? (
      <div key={seed}>
        <strong>
          {isFresh ? <CountUp to={score} /> : score.toFixed(1)}
        </strong>
        <p className={styles.late}>
          {target === undefined || passed
            ? verdicts.find(([least]) => score >= least)![1]
            : `Needed ${target}. You balanced ${run!.round}`}
        </p>
      </div>
    ) : (
      <div>
        <h2>{target ? `Score ${target} or more` : `Halve the ${paperFor(seed).name} paper`}</h2>
        <p>{!aim ? "Swipe across it so both sides weigh the same" : canCut ? "Drag the line or its ends to fine-tune" : "That misses it"}</p>
      </div>
    );

  return (
    <Arcade
      at="/games"
      backdrop={<Scenery />}
      onPointerDown={playing ? skip : undefined}
      mode={run ? `✂️ ${run.round + (passed && !playing ? 1 : 0)} balanced` : "Today’s cut"}
      stats={run ? `🏆 Best ${playing ? weighing.best : saved.bestCut}` : streak > 0 && `🔥 ${streak} ${streak === 1 ? "day" : "days"}`}
      say={say}
      action={
        playing ? (
          <button key="skip" className={`${styles.go} ${styles.skip}`} onClick={skip}>
            Skip
          </button>
        ) : done ? (
          <>
            <button key="next" className={`${styles.go} ${styles.soon}`} onClick={next}>
              {!run ? "Play endless" : passed ? "Next sheet" : "Try again"}
            </button>
            {run && !passed && (
              <button className={styles.back} onClick={() => setRun(undefined)}>
                See today’s
              </button>
            )}
          </>
        ) : (
          <button key="cut" className={styles.go} disabled={!canCut} onClick={cut}>
            Cut
          </button>
        )
      }
    >
      <div className={styles.table}>
        {done ? <Scales key={seed} seed={seed} shape={shape} line={done} play={playing} onSettle={settle} /> : <Board key={seed} seed={seed} shape={shape} aim={aim} setAim={setAim} onCut={cut} />}
        {isFresh && !playing && score !== undefined && score >= 95 && <Confetti key={`${seed} yay`} />}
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

/** Swipe to aim, adjust as much as you like. Letting go never cuts, so a slip can't cost you the day. */
function Board({ seed, shape, aim, setAim, onCut }: BoardProps) {
  const drag = useRef<Drag>(undefined);

  const at = ({ currentTarget, clientX, clientY }: PointerEvent): Point => {
    const { left, top, width } = currentTarget.getBoundingClientRect();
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
    let next: Line | undefined;
    if (!line || grabbed === undefined) next = far(from, to) > 4 ? lineThrough(from, to) : undefined;
    else if (grabbed === "middle") {
      const { angle, away } = facing(line);
      next = lineFacing(angle, away + distance(to, line) - distance(from, line));
    } else {
      const turned = line[grabbed] + Math.atan2(to[1], to[0]) - Math.atan2(from[1], from[0]);
      next = grabbed ? [line[0], turned] : [turned, line[1]];
      if (Math.abs(facing(next).away) > 44) next = undefined; // The ends would meet.
    }
    if (next) setAim(next);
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
    <svg
      className={styles.board}
      viewBox="-50 -50 100 100"
      tabIndex={0}
      role="application"
      aria-label="The shape. Swipe across it to aim, or use the arrow keys, then Enter to cut."
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={drop}
      onPointerCancel={drop}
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
  );
}
