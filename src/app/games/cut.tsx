"use client";

import { type KeyboardEvent, type PointerEvent, useMemo, useRef, useState } from "react";
import { Arcade, Confetti, CountUp } from "./arcade";
import { feel } from "./feel";
import styles from "./games.module.css";
import { getSaved, save, streakOf, useSaved } from "./saved";
import { centreOf, distance, endOf, facing, fairLine, type Line, lineFacing, lineThrough, type Point, scoreOf, shapeFor, split } from "./shapes";
import { Face, Knife, Treat, treatFor } from "./treats";

const verdicts: [least: number, words: string][] = [
  [100, "Perfectly fair!"],
  [98, "Not a crumb in it"],
  [95, "Nobody will notice"],
  [90, "Fair enough"],
  [80, "Someone noticed"],
  [60, "That’s not sharing"],
  [0, "How rude"],
];

/** What an endless run asks for. It gets harder until it's nearly perfect. */
const targetFor = (round: number) => Math.min(97, 80 + round * 2);

type Run = { id: number; round: number; line?: Line };

/** One shape a day, then endless ones: each has to beat a rising target. */
export function Cut() {
  const found = useSaved();
  const [run, setRun] = useState<Run>();
  const [aim, setAim] = useState<Line>();
  const { today = "", saved } = found ?? {};
  const seed = run ? `run ${run.id} ${run.round}` : `cut ${today}`;
  const shape = useMemo(() => shapeFor(seed), [seed]);
  if (!saved) return <Arcade at="/games" />;

  const done = run ? run.line : saved.cut[today];
  const score = done && scoreOf(split(shape, done).share);
  const target = run && targetFor(run.round);
  const passed = score !== undefined && (target === undefined || score >= target);
  const share = aim && split(shape, aim).share;
  const canCut = share !== undefined && share > 0 && share < 100;
  const streak = streakOf(saved.cut, today);

  function cut() {
    if (!aim || !canCut || done) return;
    const made = scoreOf(share);
    feel("slice");
    setTimeout(() => (made >= 95 ? feel("great") : made < (target ?? 80) ? feel("bad") : feel("good", run?.round)), 450);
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
    score !== undefined ? (
      <div key={seed}>
        <strong>
          <CountUp to={score} />
        </strong>
        <p className={styles.late}>
          {target === undefined || passed
            ? verdicts.find(([least]) => score >= least)![1]
            : `Needed ${target}. You served ${run!.round}`}
        </p>
      </div>
    ) : (
      <div>
        <h2>{target ? `Score ${target} or more` : `Share the ${treatFor(seed).name}`}</h2>
        <p>{!aim ? "Swipe across to cut two equal halves" : canCut ? "Drag the line or its ends to fine-tune" : "That misses it"}</p>
      </div>
    );

  return (
    <Arcade
      at="/games"
      mode={run ? `🧁 ${run.round + (passed ? 1 : 0)} served` : "Today’s cut"}
      stats={run ? `🏆 Best ${saved.bestCut}` : streak > 0 && `🔥 ${streak} ${streak === 1 ? "day" : "days"}`}
      say={say}
      action={
        done ? (
          <>
            <button key="next" className={`${styles.go} ${styles.soon}`} onClick={next}>
              {!run ? "Play endless" : passed ? "Next order" : "Try again"}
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
        {done ? <Halves key={seed} seed={seed} shape={shape} line={done} /> : <Board key={seed} seed={seed} shape={shape} aim={aim} setAim={setAim} onCut={cut} />}
        {score !== undefined && score >= 95 && <Confetti key={`${seed} yay`} />}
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
      <g className={styles.whole}>
        <Treat seed={seed} whole={path(shape)} piece={path(shape)} id="whole" />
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

/** The two sides, pulled apart, with where half was and what everyone thinks of it. */
function Halves({ seed, shape, line }: { seed: string; shape: Point[]; line: Line }) {
  const { front, back, share } = split(shape, line);
  const { angle } = facing(line);
  const { x1, y1, x2, y2 } = ends(line);
  const fair = scoreOf(share) >= 95;
  const sides = [
    { side: 1, piece: front, percent: share },
    { side: -1, piece: back, percent: 100 - share },
  ];
  return (
    <svg className={styles.board} data-done viewBox="-50 -50 100 100" role="img" aria-label={sides.map(({ percent }) => `${percent.toFixed(1)}%`).join(" and ")}>
      {sides.map(({ side, piece, percent }) => {
        if (!piece.length) return null;
        const [x, y] = centreOf(piece);
        const [dx, dy] = [Math.cos(angle) * 3 * side, Math.sin(angle) * 3 * side];
        return (
          <g key={side} className={styles.half} style={{ transform: `translate(${dx}px, ${dy}px)` }}>
            <Treat seed={seed} whole={path(shape)} piece={path(piece)} id={`half${side}`} />
            {percent > 50 && <line className={styles.fair} clipPath={`url(#half${side})`} {...ends(fairLine(shape, line))} />}
            <g className={styles.guest} transform={`translate(${x} ${y - 3}) scale(${Math.min(1, Math.max(0.6, percent / 35))})`}>
              <Face happy={fair || percent > 50} />
              <text y={14}>{percent.toFixed(1)}%</text>
            </g>
          </g>
        );
      })}
      <g transform={`translate(${x1} ${y1}) rotate(${(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI})`}>
        <g className={styles.knife}>
          <Knife />
        </g>
      </g>
    </svg>
  );
}
