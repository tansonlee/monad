"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { save, useSaved } from "./saved";
import styles from "./games.module.css";

const games = { "/games": "One Cut", "/games/timeline": "Timeline", "/games/roadtrip": "Road Trip", "/games/ducks": "Ducks" };

type Props = {
  at: keyof typeof games;
  /** Above the game: what this is, how it's going, and the big line. */
  mode?: ReactNode;
  stats?: ReactNode;
  say?: ReactNode;
  /** Behind everything, from edge to edge. */
  backdrop?: ReactNode;
  onPointerDown?: () => void;
  /** Under your thumb. */
  action?: ReactNode;
  children?: ReactNode;
};

export function Arcade({ at, mode, stats, say, backdrop, onPointerDown, action, children }: Props) {
  const muted = useSaved()?.saved.muted;
  return (
    <div className={styles.arcade} data-game={games[at]} onPointerDown={onPointerDown}>
      {backdrop}
      <h1 className="hidden">{games[at]}</h1>
      <header>
        <div className={styles.tabs}>
          {Object.entries(games).map(([href, label]) => (
            <Link key={href} href={href} aria-current={href === at ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </div>
        <button className={styles.sound} aria-label="Sound" aria-pressed={!muted} onClick={() => save({ muted: !muted })}>
          {muted ? "🔇" : "🔊"}
        </button>
      </header>
      <div className={styles.stats}>
        <span>{mode}</span>
        <span>{stats}</span>
      </div>
      <div className={styles.say} role="status">
        {say}
      </div>
      <div className={styles.stage}>{children}</div>
      <div className={styles.action}>{action}</div>
    </div>
  );
}

/** Counts up to a score, slowing as it nears. */
export function CountUp({ to }: { to: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const began = performance.now();
    const length = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 900;
    let frame = requestAnimationFrame(function step(now) {
      const part = Math.min(1, Math.max(0, (now - began) / length));
      setShown(to * (1 - (1 - part) ** 4));
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return (
    <>
      <span aria-hidden>{shown.toFixed(1)}</span>
      <span className="hidden">{to}</span>
    </>
  );
}

export function Confetti() {
  return (
    <div className={styles.confetti} aria-hidden>
      {Array.from({ length: 36 }, (_, i) => {
        const [angle, far] = [i * 2.4, 6 + ((i * 7) % 11)];
        return (
          <i
            key={i}
            style={{
              "--x": `${Math.cos(angle) * far}rem`,
              "--y": `${Math.sin(angle) * far - 4}rem`,
              background: `hsl(${i * 47} 90% 68%)`,
              animationDelay: `${0.45 + (i % 5) * 0.03}s`,
            } as React.CSSProperties}
          />
        );
      })}
    </div>
  );
}
