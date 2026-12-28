import type { ReactNode } from "react";
import styles from "./games.module.css";
import { randomFrom } from "./random";

type Kind = { name: string; base: string; ink: string; under: string; every: number; print: (random: () => number) => ReactNode };

/** Craft papers. `under` is the layer of card behind, which makes them look thick. */
const kinds: Kind[] = [
  { name: "spotty", base: "#f27d8d", ink: "#ffc9cf", under: "#b94f63", every: 10, print: () => <circle r={2.2} /> },
  { name: "starry", base: "#6c6fc4", ink: "#ffe08a", under: "#45478f", every: 14, print: (random) => <path d="M0-3 .9-1 3-.8 1.4.7 1.9 2.8 0 1.7-1.9 2.8-1.4.7-3-.8-.9-1Z" transform={`scale(${0.7 + random() * 0.6})`} /> },
  { name: "leafy", base: "#f6bd4a", ink: "#fff0bd", under: "#bd8420", every: 13, print: () => <path d="M-4 0Q0-3.6 4 0Q0 3.6-4 0Z" /> },
  { name: "confetti", base: "#fff3dd", ink: "#ee6c4d", under: "#cfb48d", every: 10, print: (random) => <rect x={-2} y={-0.8} width={4} height={1.6} rx={0.4} fill={["#ee6c4d", "#6c6fc4", "#4fa58a", "#f2b632"][Math.floor(random() * 4)]} /> },
  { name: "blossom", base: "#c58bd6", ink: "#f7e1fb", under: "#8a5599", every: 15, print: () => [0, 72, 144, 216, 288].map((turn) => <circle key={turn} cy={-1.9} r={1.4} transform={`rotate(${turn})`} />) },
  { name: "wavy", base: "#ee8a4e", ink: "#ffd0ab", under: "#b35a26", every: 12, print: () => <path d="M-4 0q2-3 4 0t4 0" fill="none" stroke="#ffd0ab" strokeWidth={1.3} strokeLinecap="round" /> },
];

export const paperFor = (seed: string) => kinds[Math.floor(randomFrom(`paper ${seed}`)() * kinds.length)];

/** The whole sheet, cut down to `piece`. The pale edge follows the outside only, so a cut looks freshly cut. */
export function Paper({ seed, whole, piece, id }: { seed: string; whole: string; piece: string; id: string }) {
  const { base, ink, under, every, print } = paperFor(seed);
  const random = randomFrom(`print ${seed}`);
  const across = Math.ceil(84 / every);
  return (
    <>
      <clipPath id={id}>
        <path d={piece} />
      </clipPath>
      <path d={piece} fill={under} transform="translate(0.7 1.6)" />
      <g clipPath={`url(#${id})`}>
        <path d={whole} fill={base} />
        <g fill={ink}>
          {Array.from({ length: across * across }, (_, i) => {
            const [x, y] = [i % across, Math.floor(i / across)].map((at) => (at + random() * 0.5 + 0.25) * every - 42);
            return (
              <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.floor(random() * 360)})`}>
                {print(random)}
              </g>
            );
          })}
        </g>
        <path d={whole} fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={1.6} strokeLinejoin="round" />
      </g>
    </>
  );
}

/** Pointing right, with the blades meeting at 0, 0. */
export const Scissors = ({ open }: { open: number }) => (
  <>
    {[1, -1].map((side) => (
      <g key={side} transform={`translate(-9 0) scale(1 ${side}) rotate(${open})`}>
        <path d="M-3 1.6 14 0Q12-2.4 0-2.4Z" fill="#f3f7f8" stroke="#8fa6ad" strokeWidth={0.4} />
        <ellipse cx={-9.5} cy={3.6} rx={5.4} ry={3.5} transform="rotate(-18 -9.5 3.6)" fill="none" stroke="#ee6c4d" strokeWidth={2.2} />
      </g>
    ))}
    <circle cx={-9} r={1} fill="#8fa6ad" />
  </>
);

/** Sky and hills, each cut from its own sheet. */
export const Scenery = () => (
  <div className={styles.scenery} aria-hidden>
    <i className={styles.sunny} />
    <svg className={styles.cloud} viewBox="0 0 140 62">
      {["#24474f33", "#fff"].map((fill, i) => (
        <path key={fill} transform={i ? "" : "translate(1 4)"} fill={fill} d="M4 44q0-20 22-20 8-21 32-16 20-14 36 7 32-3 34 20 0 13-14 13H16Q4 48 4 44Z" />
      ))}
    </svg>
    <svg className={styles.hills} viewBox="0 0 402 260" preserveAspectRatio="none">
      {[
        ["#79b98a", "M0 84Q110 0 230 74T402 40V260H0Z"],
        ["#549b75", "M0 150Q150 74 402 136V260H0Z"],
      ].map(([fill, d]) => (
        <g key={fill}>
          <path d={d} fill="#24474f" opacity={0.18} transform="translate(0 -5)" />
          <path d={d} fill={fill} />
        </g>
      ))}
    </svg>
  </div>
);
