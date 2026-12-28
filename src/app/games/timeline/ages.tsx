import type { CSSProperties, ReactNode } from "react";
import styles from "../games.module.css";

// Only scenery. The events lie on top wherever they go, so it says nothing about when something happened.

export type Scene = { sky: string; ground: string; art: ReactNode };

const stars = Array.from({ length: 30 }, (_, i) => (
  <circle key={i} cx={(i * 67) % 400} cy={(i * 41) % 72} r={0.5 + (i % 3) * 0.4} fill="#fff" opacity={0.4 + (i % 4) * 0.2} />
));

/** From a cave to the Moon. Each is drawn 402 by 100, with what matters on the right. */
export const ages: Scene[] = [
  {
    sky: "linear-gradient(#170c08, #5a3220)",
    ground: "#120805",
    art: (
      <>
        <path d="M150 0Q168 20 196 10T252 12 310 16 360 8 402 20V0Z" fill="#170c08" />
        <circle className={styles.glow} cx={330} cy={80} r={70} fill="#ff9a3d" opacity={0.28} />
        <path
          d="M212 58q8-20 28-15 16-7 30 3 9 2 7 13M218 62l-3 17M230 64v15M258 62l2 17M270 60l4 18M212 56q-9-3-10-13M210 52q-13 0-14-9"
          fill="none"
          stroke="#e08a4a"
          strokeWidth={3.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g className={styles.fire}>
          <path d="M330 84q-19-14-4-32 1 9 7 9-2-14 9-22 0 13 9 21 6 14-7 24Z" fill="#ff7a2f" />
          <path d="M335 84q-9-8-1-18 3 6 6 5 5 7-1 13Z" fill="#ffe08a" />
        </g>
        <path d="M316 88l38-6M316 82l38 6" stroke="#2a150c" strokeWidth={6} strokeLinecap="round" />
        <path d="M-900 100V92H0Q200 80 402 92H1300V100Z" fill="#120805" />
      </>
    ),
  },
  {
    sky: "linear-gradient(#f2a65a, #c9582f)",
    ground: "#6b2614",
    art: (
      <>
        <circle cx={248} cy={42} r={21} fill="#ffe3a6" />
        <path d="M262 90 318 18 374 90Z" fill="#a8431f" />
        <path d="M318 18 374 90H336Z" fill="#7c2d17" />
        <path d="M212 90 246 52 280 90Z" fill="#b9532a" />
        <path d="M246 52 280 90H258Z" fill="#8a361b" />
        <g className={styles.sway} stroke="#4c1a0e" strokeWidth={4} fill="none" strokeLinecap="round">
          <path d="M386 90Q382 66 388 50M388 50q-14-10-20 2M388 50q-4-15-18-11M388 50q8-12 14-6M388 50q12 0 11 11" />
        </g>
        <path d="M-900 100V90H0Q90 78 200 88T402 90H1300V100Z" fill="#6b2614" />
      </>
    ),
  },
  {
    sky: "linear-gradient(#ffe6a3, #f0b03f)",
    ground: "#b97a1a",
    art: (
      <>
        <circle className={styles.glow} cx={302} cy={46} r={46} fill="#fff6d6" opacity={0.7} />
        <path d="M-900 100V90H0Q120 74 230 84T402 90H1300V100Z" fill="#b97a1a" />
        <path d="M236 32 302 8 368 32Z" fill="#fffaf0" />
        <path d="M238 32h128v8H238Z" fill="#ecd8a4" />
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={`M${243 + i * 18} 40h10v38h-10Z`} fill="#fffaf0" />
        ))}
        <path d="M232 78h140v6H232Z" fill="#fffaf0" />
        <path d="M226 84h152v6H226Z" fill="#ecd8a4" />
        <path d="M200 90q-6-32 0-44 7 14 6 44ZM388 90q-5-28 1-38 6 12 5 38Z" fill="#7b7a2c" />
      </>
    ),
  },
  {
    sky: "linear-gradient(#8fb6b0, #3e6a69)",
    ground: "#132829",
    art: (
      <>
        <circle cx={222} cy={30} r={13} fill="#f7f2d8" />
        <path d="M100 100Q200 50 300 78T402 90H1300V100Z" fill="#2c5250" />
        <g fill="#1a3536">
          <path d="M266 94V44h7v6h6v-6h7v6h6v-6h7V60h40V38h7v6h6v-6h7v6h6v-6h7V94Z" />
          <path d="M306 60V22h6v5h6v-5h6v5h6v-5h6V60Z" />
        </g>
        <path d="M313 92V74a8 8 0 0 1 16 0v18Z" fill="#f2c25c" />
        <path d="M280 62v8M362 56v8M321 34v9" stroke="#f2c25c" strokeWidth={4} strokeLinecap="round" />
        <path d="M321 22V6l17 5-17 6M282 44V28l14 5-14 5M362 38V22l14 5-14 5" stroke="#1a3536" strokeWidth={2} fill="#d9503f" />
        <path d="M-900 100V94H0Q200 82 402 92H1300V100Z" fill="#132829" />
      </>
    ),
  },
  {
    sky: "linear-gradient(#7fd0dc, #2a7f9e)",
    ground: "#144e68",
    art: (
      <>
        <circle cx={376} cy={26} r={13} fill="#fff3c4" />
        <g className={styles.sail}>
          <path d="M254 66h88q-8 24-22 24h-46q-16-2-20-24Z" fill="#5b2f1d" />
          <path d="M256 70h84" stroke="#f0c05a" strokeWidth={3} />
          <path d="M278 66V16M308 66V8M330 66V26" stroke="#3b1d11" strokeWidth={3} />
          <path d="M262 24q16 8 30 0 8 16 0 30-14-6-30 0 10-14 0-30ZM292 14q16 9 32 0 9 20 0 40-16-7-32 0 10-20 0-40Z" fill="#fffaf0" />
          <path d="M308 26v14M301 33h14" stroke="#d9503f" strokeWidth={4} />
          <path d="M308 8l15-4v8Z" fill="#d9503f" />
        </g>
        <path d={`M-900 100V88H0${"q17-8 34 0t34 0".repeat(6)}H1300V100Z`} fill="#144e68" />
      </>
    ),
  },
  {
    sky: "linear-gradient(#d9a7a0, #7d4a63)",
    ground: "#2e1830",
    art: (
      <>
        <circle cx={246} cy={34} r={19} fill="#ffdcb0" />
        <path d="M208 94V60l14-9v9l14-9v9l14-9v43ZM254 94V34h9v60ZM364 94V48h9v46ZM376 94V38h9v56Z" fill="#4d2a44" />
        <g className={styles.smoke} stroke="#f6e3dc" strokeWidth={7} fill="none" strokeLinecap="round" opacity={0.8}>
          <path d="M259 30q-3-12 9-13 2-11 14-8M381 34q-2-11 6-12 3-9 9-8" />
        </g>
        <path d="M314 6 318 36 326 62 344 94H331Q314 66 297 94H284L302 62 310 36Z" fill="#2e1830" />
        <path d="M301 62h26M307 40h14" stroke="#2e1830" strokeWidth={5} />
        <path d="M-900 92H1300v8H-900Z" fill="#2e1830" />
      </>
    ),
  },
  {
    sky: "linear-gradient(#1a1550, #4a2a8c)",
    ground: "#c9c4ea",
    art: (
      <>
        {stars}
        <circle cx={372} cy={24} r={16} fill="#ff8fc7" />
        <ellipse cx={372} cy={24} rx={27} ry={5} fill="none" stroke="#ffd1ea" strokeWidth={3} transform="rotate(-18 372 24)" />
        <path d="M-900 100V96H0Q290 70 402 92H1300V100Z" fill="#c9c4ea" />
        <g className={styles.rocket}>
          <path d="M296 60q8 34 16 0Z" fill="#ffc23d" />
          <path d="M304 8q17 16 13 52H291Q287 24 304 8Z" fill="#fff" />
          <path d="M304 8q9 8 12 20H292q3-12 12-20Z" fill="#ff5f7e" />
          <circle cx={304} cy={38} r={6} fill="#4bd6ff" stroke="#2a2170" strokeWidth={2} />
          <path d="M291 46 280 66l12-5ZM317 46l11 20-12-5Z" fill="#ff5f7e" />
        </g>
      </>
    ),
  },
];

/** One scene behind each row. The last has a rocket, which leaves in a `Liftoff` when a round is flawless. */
export function Scenery({ scenes, launch }: { scenes: Scene[]; launch: boolean }) {
  return (
    <div className={styles.ages} data-launch={launch || undefined} aria-hidden>
      {scenes.map(({ sky, ground, art }, i) => (
        <div key={i} className={styles.age} style={{ "--i": i, "--sky": sky, "--ground": ground } as CSSProperties}>
          <svg viewBox="0 0 402 100">{art}</svg>
        </div>
      ))}
    </div>
  );
}

/** In front of everything, from the bottom of the timeline to the top of the screen. */
export const Liftoff = () => (
  <svg className={styles.liftoff} viewBox="0 0 48 130" aria-hidden>
    <path d="M14 66Q24 150 34 66Z" fill="#ff9a2e" />
    <path d="M18 66Q24 118 30 66Z" fill="#ffe08a" />
    <path d="M24 2q20 18 16 62H8Q4 20 24 2Z" fill="#fff" />
    <path d="M24 2q12 10 15 26H9Q12 12 24 2Z" fill="#ff5f7e" />
    <circle cx={24} cy={40} r={7} fill="#4bd6ff" stroke="#2a2170" strokeWidth={2.5} />
    <path d="M8 46-2 72l14-8ZM40 46l10 26-14-8Z" fill="#ff5f7e" />
  </svg>
);
