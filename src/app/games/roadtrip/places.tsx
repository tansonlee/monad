import styles from "../games.module.css";
import type { Scene } from "../timeline/ages";

const stars = Array.from({ length: 26 }, (_, i) => (
  <circle key={i} cx={(i * 71) % 400} cy={(i * 37) % 60} r={0.5 + (i % 3) * 0.4} fill="#fff" opacity={0.4 + (i % 4) * 0.2} />
));
const pine = (x: number, y: number, size: number) => (
  <path key={x} d={`M${x} ${y - size}l${size * 0.3} ${size * 0.45}h${-size * 0.1}l${size * 0.2} ${size * 0.55}h${-size * 0.8}l${size * 0.2} ${-size * 0.55}h${-size * 0.1}Z`} />
);

/** From the Arctic to Florida. */
export const places: Scene[] = [
  {
    // The northern lights, and a moose.
    sky: "linear-gradient(#061527, #14506a)",
    ground: "#dcecf5",
    art: (
      <>
        {stars}
        <g className={styles.glow} fill="none" strokeLinecap="round" opacity={0.75}>
          <path d="M120 40Q180 8 240 30T360 18 420 26" stroke="#5df2b0" strokeWidth={12} opacity={0.45} />
          <path d="M150 54Q210 24 270 42T400 34" stroke="#a78bff" strokeWidth={8} opacity={0.45} />
        </g>
        <path d="M-900 100V94H0Q200 80 402 90H1300V100Z" fill="#dcecf5" />
        <g fill="#0b2a35">{[pine(214, 90, 34), pine(236, 89, 24), pine(386, 91, 38)]}</g>
        <g fill="#2a1a16">
          <path d="M290 56q14-8 32-4l12-10 14 4 6 8-6 4-8-1-6 11-4 20h-4l-1-18h-22l-3 18h-4l-1-20q-8-4-5-12Z" />
        </g>
        <path d="M336 43q-10-3-11-14M326 36l-7-5M340 43q8-5 7-16M346 34l7-7" stroke="#c9a27c" strokeWidth={3} fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    // The Rockies.
    sky: "linear-gradient(#ffc7a8, #f3909a)",
    ground: "#1f6f78",
    art: (
      <>
        <circle cx={232} cy={36} r={17} fill="#fff1cf" />
        <path d="M170 92 226 46 262 74 318 12 402 88V92Z" fill="#5a5c8f" />
        <path d="M318 12 402 88H336Z" fill="#454672" />
        <path d="M318 12 296 36l9-2 6 8 8-8 9 9 7-6 8 1ZM226 46l-14 12 9-1 6 5 6-6 8 2Z" fill="#fff" />
        <path d="M-900 100V88H1300V100Z" fill="#1f6f78" />
        <path d="M250 93h54M320 96h46" stroke="#7fd0d0" strokeWidth={2} strokeLinecap="round" />
        <g fill="#17443f">{[pine(196, 90, 26), pine(212, 91, 34), pine(372, 91, 36), pine(390, 90, 26)]}</g>
      </>
    ),
  },
  {
    // Niagara Falls.
    sky: "linear-gradient(#bfe9f5, #6fc0dc)",
    ground: "#1c6d94",
    art: (
      <>
        <g className={styles.glow} fill="none" strokeWidth={4} opacity={0.8}>
          {["#ff8f8f", "#ffd76a", "#8ee59a", "#8fb8ff"].map((colour, i) => (
            <path key={colour} d={`M${196 + i * 4} 92A${64 - i * 4} ${64 - i * 4} 0 0 1 ${324 - i * 4} 92`} stroke={colour} />
          ))}
        </g>
        <path d="M250 34H1300V94H262Q246 66 250 34Z" fill="#3f6b52" />
        <path d="M262 36Q318 48 402 36H1300V94H270Q258 66 262 36Z" fill="#eafaff" />
        <g className={styles.falls} stroke="#8fd3ea" strokeWidth={3} strokeLinecap="round" strokeDasharray="14 8">
          <path d="M276 42v50M292 45v47M308 46v46M324 46v46M340 45v47M356 44v48M372 42v50M388 41v51" />
        </g>
        <g className={styles.smoke} fill="#fff" opacity={0.85}>
          <circle cx={280} cy={90} r={9} />
          <circle cx={304} cy={92} r={11} />
          <circle cx={332} cy={91} r={10} />
          <circle cx={360} cy={92} r={12} />
          <circle cx={388} cy={91} r={9} />
        </g>
        <path d="M-900 92H1300V100H-900Z" fill="#1c6d94" />
        <path d="M206 84h34l-6 10h-22ZM214 84v-7h16v7" fill="#fff" stroke="#d9503f" strokeWidth={2} />
      </>
    ),
  },
  {
    // New York.
    sky: "linear-gradient(#ffb36b, #e0607e)",
    ground: "#2b1d4a",
    art: (
      <>
        <circle cx={250} cy={52} r={22} fill="#ffe7ae" />
        <path d="M262 94V60h16V46h14v48ZM296 94V38h8V26h4V10h2v16h4v12h8v56ZM326 94V54h18v40ZM348 94V44l9-14 9 14v50ZM370 94V58h14V50h18v44Z" fill="#4a2f6b" />
        <path d="M268 66v4M284 54v4M284 70v4M302 48v4M316 62v4M302 76v4M332 62v4M338 76v4M357 52v4M357 70v4M378 66v4M392 60v4M392 78v4" stroke="#ffd76a" strokeWidth={4} />
        <g fill="#2f8f83">
          <path d="M200 94V80h28v14Z" fill="#8a5b72" />
          <path d="M206 80q2-24 5-30h7q6 10 6 30Z" />
          <circle cx={214} cy={44} r={5} />
          <path d="M207 41l-3-5 6 2 1-6 3 5 4-5 0 6 6-1-4 5Z" />
          <path d="M210 53 200 34l4-2 11 17Z" />
          <path d="M202 34q-7-4-2-12 6 5 4 11Z" fill="#ffd76a" />
        </g>
        <path d="M-900 92H1300V100H-900Z" fill="#2b1d4a" />
      </>
    ),
  },
  {
    // A diner on Route 66.
    sky: "linear-gradient(#35346f, #a3568f)",
    ground: "#2a2436",
    art: (
      <>
        <path d="M236 90V58H376V90Z" fill="#e9eef5" />
        <path d="M230 58q0-8 8-8H374q8 0 8 8Z" fill="#e8505b" />
        <path d="M236 80H376" stroke="#e8505b" strokeWidth={4} />
        <path d="M246 63h26v13h-26ZM278 63h26v13h-26ZM340 63h28v13h-28Z" fill="#ffdf8a" />
        <path d="M312 63h20v27h-20Z" fill="#4bb8c4" />
        <g className={styles.neon} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M262 46V20h76v26Z" fill="#241d3f" stroke="#ff7ac6" strokeWidth={3} />
          <path d="M271 28v10q8 0 8-5t-8-5M286 28v10M293 38V28l7 10V28M314 28h-7v10h7M307 33h5M321 38V28q8 0 8 3t-8 3l8 4" stroke="#7df3ff" strokeWidth={2.4} />
        </g>
        <path d="M-900 90H1300V100H-900Z" fill="#2a2436" />
        <path d="M-900 96H1300" stroke="#ffd76a" strokeWidth={1.6} strokeDasharray="14 10" />
        <g className={styles.drive}>
          <path d="M176 92q-2-9 8-10l8-9h20l9 9q12 0 11 10Z" fill="#4bd0c0" />
          <path d="M188 81l6-6h7v6ZM204 75h7l6 6h-13Z" fill="#eafaff" />
          <circle cx={190} cy={92} r={5} fill="#14101f" stroke="#fff" strokeWidth={2} />
          <circle cx={219} cy={92} r={5} fill="#14101f" stroke="#fff" strokeWidth={2} />
        </g>
      </>
    ),
  },
  {
    // Chichén Itzá, among the cactuses.
    sky: "linear-gradient(#ffd27a, #f08a4b)",
    ground: "#9c4a2c",
    art: (
      <>
        <circle className={styles.glow} cx={318} cy={34} r={34} fill="#fff0bd" opacity={0.8} />
        <path d="M150 92V70l8-8h28l8 8v22Z" fill="#c9653a" />
        <path d="M252 92v-9h132v9ZM262 83v-9h112v9ZM272 74v-9h92v9ZM282 65v-9h72v9ZM292 56v-9h52v9Z" fill="#f3dcb0" />
        <path d="M252 85h132M262 76h112M272 67h92M282 58h72" stroke="#cfa877" strokeWidth={2} />
        <path d="M300 47V32h36v15ZM296 32h44v-4h-44Z" fill="#fbeccb" />
        <path d="M313 47V37h10v10Z" fill="#7a3a22" />
        <path d="M308 92l4-45h12l4 45Z" fill="#dcbb88" />
        <path d="M-900 100V92H0Q200 84 402 92H1300V100Z" fill="#9c4a2c" />
        <path d="M222 92V50M222 74h-12V62M222 68h12V56" stroke="#2f7a55" strokeWidth={8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={222} cy={45} r={4} fill="#ff6f91" />
      </>
    ),
  },
  {
    // Cape Canaveral.
    sky: "linear-gradient(#2b2370, #e0688e)",
    ground: "#f6dca6",
    art: (
      <>
        {stars}
        <path d="M-900 78H1300V100H-900Z" fill="#2f7fa8" />
        <path d="M-900 100V96H0Q220 78 402 86H1300V100Z" fill="#f6dca6" />
        <path d="M330 90V16h8v74M330 26l8 10-8 10 8 10-8 10 8 10M330 24h-10M330 50h-10" stroke="#d9503f" strokeWidth={2.5} fill="none" />
        <path d="M280 90h64v5h-64Z" fill="#5b5675" />
        <g className={styles.sway} stroke="#5b3324" strokeWidth={4} fill="none" strokeLinecap="round">
          <path d="M378 92Q372 68 380 50" />
          <path d="M380 50q-14-9-20 3M380 50q-4-15-18-10M380 50q8-12 14-5M380 50q12 0 10 12" stroke="#1f6b4f" />
        </g>
        <g className={styles.rocket}>
          <path d="M296 72q8 32 16 0Z" fill="#ffc23d" />
          <path d="M304 10q12 14 11 62H293Q292 24 304 10Z" fill="#fff" />
          <path d="M304 10q8 8 10 20H294q2-12 10-20Z" fill="#d9503f" />
          <path d="M293 58h22v6H293Z" fill="#2b4a9e" />
          <circle cx={304} cy={42} r={5} fill="#4bd6ff" stroke="#2b4a9e" strokeWidth={2} />
          <path d="M293 62 284 78l9-4ZM315 62l9 16-9-4Z" fill="#d9503f" />
        </g>
      </>
    ),
  },
];
