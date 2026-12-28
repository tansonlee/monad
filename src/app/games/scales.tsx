"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { feel } from "./feel";
import styles from "./games.module.css";
import { Paper, Scissors } from "./paper";
import { endOf, facing, fairLine, type Line, type Point, split } from "./shapes";

/* Everything below follows from one clock, in seconds. Finished means the clock is at its end, so skipping, reopening
   and reduced motion all show the same thing. */

const snipped = 0.6;
const flights = [
  [0.95, 1.4],
  [1.35, 1.8],
]; // When each half takes off and lands.
const end = 3;
const cues: [at: number, play: () => void][] = [
  [0.22, () => feel("snip")],
  [0.42, () => feel("snip")],
  [flights[0][1], () => feel("land", 0)],
  [flights[1][1], () => feel("land", 1)],
];

const pivot = -33;
const arm = 27;
const hang = 46; // From the beam down to a pan.

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const smooth = (x: number) => x * x * (3 - 2 * x);
const mix = (a: number, b: number, x: number) => a + (b - a) * x;
const bounce = (since: number) => (since < 0 ? 0 : Math.exp(-7 * since) * Math.cos(20 * since));
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** How far the beam tips, in degrees. Steep at first, so even one percent shows. Positive is down on the right. */
const tiltFor = (difference: number) => Math.sign(difference) * 15 * (1 - Math.exp(-Math.abs(difference) / 9));

/** The beam's swing, as a spring: pulled by the first half to land, then by both. */
function swing(final: number) {
  const step = 1 / 240;
  let [tilt, speed] = [0, 0];
  return Array.from({ length: end / step + 1 }, (_, i) => {
    const t = i * step;
    const pull = t < flights[0][1] ? 0 : t < flights[1][1] ? -11 : final;
    speed += ((pull - tilt) * 95 - speed * 5) * step;
    tilt += speed * step;
    return mix(tilt, final, smooth(part(t, 2.35, end)));
  });
}

const path = (shape: Point[]) => `M${shape.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}Z`;

type Props = { seed: string; shape: Point[]; line: Line; play: boolean; onSettle: () => void };

/** Snips the sheet and weighs the halves. They stand on their cut edge, the left one in the left pan. */
export function Scales({ seed, shape, line, play, onSettle }: Props) {
  const [clock, setClock] = useState(0);
  const t = play ? clock : end;

  const settle = useEffectEvent(onSettle);
  useEffect(() => {
    if (!play) return;
    const began = performance.now();
    const waiting = [...cues];
    let frame = requestAnimationFrame(function step(now) {
      const at = Math.max(0, (now - began) / 1000);
      while (waiting.length && at >= waiting[0][0]) waiting.shift()![1]();
      if (at >= end) return settle();
      setClock(at);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [play]);

  const { halves, size, swings, papers } = useMemo(() => {
    const { front, back, share } = split(shape, line);
    const { angle, away } = facing(line);
    const [nx, ny] = [Math.cos(angle), Math.sin(angle)];
    const halves = [
      { piece: front, side: 1, percent: share },
      { piece: back, side: -1, percent: 100 - share },
    ].map(({ piece, side, percent }) => {
      const along = piece.map(([x, y]) => y * nx - x * ny);
      const [low, high] = [Math.min(...along), Math.max(...along)];
      const middle = (low + high) / 2;
      const turn = ((-90 * side - (angle * 180) / Math.PI + 540) % 360) - 180;
      return {
        percent,
        out: [nx * side, ny * side],
        base: [nx * away - ny * middle, ny * away + nx * middle], // The middle of the cut edge.
        turn: turn < -180 ? turn + 360 : turn,
        wide: high - low,
        tall: Math.max(...piece.map(([x, y]) => Math.abs(x * nx + y * ny - away))),
        d: path(piece),
      };
    });
    if (halves[0].out[0] > 0) halves.reverse(); // Whichever is on the left goes left.
    const size = Math.min(0.62, ...halves.map(({ wide, tall }) => Math.min(35 / wide, 32 / tall)));
    const fair = fairLine(shape, line).map(endOf);
    const heavier = halves[0].percent > halves[1].percent ? 0 : 1;
    const papers = halves.map(({ d, percent }, i) => (
      <g key={i}>
        <Paper seed={seed} whole={path(shape)} piece={d} id={`half${i}`} />
        {i === heavier && percent > 50 && (
          <g clipPath={`url(#half${i})`} className={styles.fair}>
            <path d={`M${fair.map((at) => at.join(" ")).join("L")}`} />
          </g>
        )}
      </g>
    ));
    return { halves, size, papers, swings: swing(tiltFor(halves[1].percent - halves[0].percent)) };
  }, [seed, shape, line]);

  const tilt = swings[Math.min(swings.length - 1, Math.round(t * 240))];
  const pans = [-1, 1].map((side, i) => {
    const since = t - flights[i][1];
    const top = [side * arm * Math.cos(radians(tilt)), pivot + side * arm * Math.sin(radians(tilt))];
    return { top, x: top[0], y: top[1] + hang + (since < 0 ? 0 : 3 * Math.exp(-6 * since) * Math.sin(18 * since)) };
  });
  const up = part(t, 0.6, 1.05);
  const rise = (1 - up) ** 3 * 95 - Math.sin(up * Math.PI) * 4;

  const pieces = halves.map(({ out, base, turn }, i) => {
    const [from, to] = flights[i];
    const fly = part(t, from, to);
    const across = smooth(fly);
    const apart = smooth(part(t, snipped - 0.08, from)) * 4;
    const squash = 0.24 * bounce(t - to) * (t >= to ? 1 : 0);
    const [x, y] = [mix(base[0] + out[0] * apart, pans[i].x, across), mix(base[1] + out[1] * apart, pans[i].y + 0.6, across) - 75 * fly * (1 - fly)];
    const grown = mix(1, size, across);
    return (
      <g
        key={i}
        transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(grown * (1 + squash * 0.6)).toFixed(4)} ${(grown * (1 - squash)).toFixed(4)}) rotate(${(turn * across).toFixed(2)}) translate(${-base[0]} ${-base[1]})`}
      >
        {papers[i]}
      </g>
    );
  });

  const [[ax, ay], [bx, by]] = line.map(endOf);
  const length = Math.hypot(bx - ax, by - ay);
  const snip = part(t, 0, snipped);
  const [heading, reach] = [(Math.atan2(by - ay, bx - ax) * 180) / Math.PI, snip * (length + 14)];
  return (
    <svg
      className={styles.weighing}
      data-settled={!play || undefined}
      viewBox="-50 -50 100 100"
      role="img"
      aria-label={play ? "Weighing the halves" : halves.map(({ percent }) => `${percent.toFixed(1)}%`).join(" on the left and ") + " on the right"}
    >
      <g opacity={1 - part(t, 0.55, 0.85)}>
        <Mat />
      </g>
      <g transform={`translate(0 ${rise.toFixed(2)})`} opacity={part(t, 0.6, 0.75)}>
        <path d="M-1.6-34h5L6.4 43H-3.6Z" fill="#24474f" opacity={0.2} />
        <path d="M-2.6-35h5.2L5 42H-5Z" fill="#b77b45" />
        <path d="M-20 47Q0 33 20 47Z" fill="#24474f" opacity={0.2} transform="translate(1 1.4)" />
        <path d="M-20 47Q0 33 20 47Z" fill="#96602f" />
        <g transform={`translate(0 ${pivot}) rotate(${tilt.toFixed(3)})`} data-tilt={tilt.toFixed(2)}>
          <rect x={-29} y={-1} width={60} height={4.4} rx={1.4} fill="#24474f" opacity={0.2} />
          <rect x={-30} y={-2.2} width={60} height={4.4} rx={1.4} fill="#96602f" />
          <circle r={4.4} fill="#f2b632" />
          <circle r={1.6} fill="#c98d18" />
        </g>
        {pans.map(({ top, x, y }, i) => (
          <path key={i} d={`M${x - 18} ${y}L${top[0]} ${top[1]}L${x + 18} ${y}`} fill="none" stroke="#7a5230" strokeWidth={0.8} strokeLinejoin="round" />
        ))}
      </g>
      {/* In front of the pans until they land in them. */}
      {pieces.filter((_, i) => t >= flights[i][1])}
      <g transform={`translate(0 ${rise.toFixed(2)})`} opacity={part(t, 0.6, 0.75)}>
        {pans.map(({ x, y }, i) => (
          <g key={i} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`} data-pan={y.toFixed(2)}>
            <path d="M-20 0H20Q0 19-20 0Z" fill="#24474f" opacity={0.2} transform="translate(0.8 1.6)" />
            <path d="M-20 0H20Q0 19-20 0Z" fill="#f2b632" />
            <path d="M-20 0H20L18.4 1.5H-18.4Z" fill="#ffd772" />
            {!play && <text y={6.6}>{halves[i].percent.toFixed(1)}%</text>}
          </g>
        ))}
      </g>
      {pieces.filter((_, i) => t < flights[i][1])}
      {snip < 1 && (
        <g transform={`translate(${ax} ${ay}) rotate(${heading})`}>
          <path d={`M0 0H${Math.min(length, reach)}`} stroke="#fffaf0" strokeWidth={1.1} />
          <g transform={`translate(${reach} 0)`} opacity={1 - part(t, snipped - 0.08, snipped)}>
            <Scissors open={3 + 17 * Math.abs(Math.cos(t * Math.PI * 5))} />
          </g>
        </g>
      )}
    </svg>
  );
}

/** What the sheet lies on while you aim. Plain, so it gives nothing away. */
export const Mat = () => (
  <>
    <circle r={49} cx={0.5} cy={1.8} fill="#24474f" opacity={0.2} />
    <circle r={49} fill="#fffaf0" />
  </>
);
