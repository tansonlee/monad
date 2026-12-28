import type { ReactNode } from "react";
import { randomFrom } from "./random";

type Kind = {
  name: string;
  base: string;
  crust: string;
  side: string;
  /** Lines or crumbs under the toppings. */
  under?: ReactNode;
  /** How far apart the toppings are. */
  every: number;
  topping: (random: () => number, i: number) => ReactNode;
};

const sprinkles = ["#fff", "#ffd84d", "#6fd3ff", "#8ce08a", "#b48cff", "#ff5f7e"];
const sprinkle = (_: unknown, i: number) => <rect x={-2} y={-0.6} width={4} height={1.2} rx={0.6} fill={sprinkles[i % sprinkles.length]} />;
const grid = Array.from({ length: 12 }, (_, i) => i * 9 - 50);

const kinds: Kind[] = [
  {
    name: "cookie",
    base: "#eab26c",
    crust: "#d0914a",
    side: "#a86c30",
    every: 13,
    topping: (random) => (
      <>
        <circle r={2 + random() * 1.2} fill="#5a3223" />
        <circle cx={-0.7} cy={-0.8} r={0.6} fill="#94604a" />
      </>
    ),
  },
  { name: "strawberry doughnut", base: "#ff9dc0", crust: "#ffc3d8", side: "#dd9a52", every: 9.5, topping: sprinkle },
  {
    name: "watermelon",
    base: "#ff6f7d",
    crust: "#4fb86a",
    side: "#2f8a4c",
    every: 12,
    topping: () => <path d="M0-1.8Q1.8 1 0 1.8Q-1.8 1 0-1.8Z" fill="#4a2030" />,
  },
  {
    name: "waffle",
    base: "#f7c463",
    crust: "#e3a13d",
    side: "#b87420",
    under: (
      <path d={grid.map((at) => `M${at}-50V50M-50 ${at}H50`).join("")} transform="rotate(40)" stroke="#e3a13d" strokeWidth={2} fill="none" />
    ),
    every: 17,
    topping: () => (
      <>
        <circle r={2.4} fill="#5c6bd6" />
        <circle cx={-0.8} cy={-0.8} r={0.7} fill="#a9b4ff" />
      </>
    ),
  },
  {
    name: "pizza",
    base: "#ffd766",
    crust: "#e39a48",
    side: "#b46d28",
    every: 14,
    topping: (_, i) =>
      i % 3 === 2 ? (
        <path d="M-2.4 0Q0-2.6 2.4 0Q0 2.6-2.4 0Z" fill="#4da65a" />
      ) : (
        <>
          <circle r={3.6} fill="#e4533f" />
          <circle cx={-1} cy={-1} r={0.6} fill="#ff9280" />
          <circle cx={1.2} cy={0.8} r={0.5} fill="#ff9280" />
        </>
      ),
  },
  {
    name: "mint choc chip",
    base: "#a5ead0",
    crust: "#d3f7e9",
    side: "#d99b5b",
    every: 10,
    topping: () => <rect x={-1.4} y={-0.9} width={2.8} height={1.8} rx={0.4} fill="#5b3a2e" />,
  },
];

export const treatFor = (seed: string) => kinds[Math.floor(randomFrom(`treat ${seed}`)() * kinds.length)];

/** The whole treat, cut down to `piece`. The crust follows the outside only, so a cut looks freshly cut. */
export function Treat({ seed, whole, piece, id }: { seed: string; whole: string; piece: string; id: string }) {
  const { base, crust, side, under, every, topping } = treatFor(seed);
  const random = randomFrom(`toppings ${seed}`);
  const across = Math.ceil(84 / every);
  const toppings = Array.from({ length: across * across }, (_, i) => {
    const [x, y] = [i % across, Math.floor(i / across)].map((at) => (at + random() * 0.7 + 0.15) * every - 42);
    return (
      <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.floor(random() * 360)})`}>
        {topping(random, i)}
      </g>
    );
  });
  return (
    <>
      <clipPath id={id}>
        <path d={piece} />
      </clipPath>
      <path d={piece} fill={side} transform="translate(0 2)" />
      <g clipPath={`url(#${id})`}>
        <path d={whole} fill={base} />
        {under}
        {toppings}
        <path d={whole} fill="none" stroke={crust} strokeWidth={5} strokeLinejoin="round" />
      </g>
    </>
  );
}

/** Whoever got this piece, and what they think of it. */
export function Face({ happy }: { happy: boolean }) {
  return (
    <g fill="none" stroke="#3b1c1c" strokeWidth={1.1} strokeLinecap="round">
      <ellipse rx={11} ry={7.5} cy={0.8} fill="#fffaf2" stroke="none" opacity={0.92} />
      <ellipse cx={-7} cy={2.4} rx={1.8} ry={1.1} fill="#ff9db0" stroke="none" />
      <ellipse cx={7} cy={2.4} rx={1.8} ry={1.1} fill="#ff9db0" stroke="none" />
      {happy ? (
        <>
          <path d="M-6 0q1.6-2.6 3.2 0M2.8 0q1.6-2.6 3.2 0" />
          <path d="M-2 1.8q2 4.4 4 0Z" fill="#ff6f8d" />
        </>
      ) : (
        <>
          <circle cx={-4.2} cy={0} r={1} fill="#3b1c1c" />
          <circle cx={4.2} cy={0} r={1} fill="#3b1c1c" />
          <path d="M-6-3l3 1M6-3l-3 1M-1.8 4.4q1.8-2.4 3.6 0" />
          <path d="M5.4 1.6q1.7 2.6 0 3.2q-1.7-.6 0-3.2Z" fill="#6fc8ff" stroke="none" />
        </>
      )}
    </g>
  );
}

export const Knife = () => (
  <g>
    <path d="M0 0Q-2-6-24-6.5V0Z" fill="#f4f8fc" stroke="#9fb0c4" strokeWidth={0.5} />
    <rect x={-40} y={-6.5} width={17} height={4.6} rx={2} fill="#e2477a" />
    <circle cx={-28} cy={-4.2} r={0.7} fill="#fff" />
    <circle cx={-35} cy={-4.2} r={0.7} fill="#fff" />
  </g>
);
