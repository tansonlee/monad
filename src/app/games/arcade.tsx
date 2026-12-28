"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import styles from "./games.module.css";
import { allLives, type Game, mute, useGames } from "./runs";

const games: Record<Game, { href: string; label: string; life: string }> = {
  cut: { href: "/games", label: "One Cut", life: "✂️" },
  timeline: { href: "/games/timeline", label: "Timeline", life: "🔥" },
  roadtrip: { href: "/games/roadtrip", label: "Road Trip", life: "⛽" },
  ducks: { href: "/games/ducks", label: "Ducks", life: "🍞" },
};
export const lifeOf = (game: Game) => games[game].life;

type Props = {
  game: Game;
  lives?: number;
  score?: number;
  /** The big line, above the game. */
  say?: ReactNode;
  /** Behind everything, from edge to edge. */
  backdrop?: ReactNode;
  onPointerDown?: () => void;
  /** Under your thumb. */
  action?: ReactNode;
  children?: ReactNode;
};

export function Arcade({ game, lives = 0, score = 0, say, backdrop, onPointerDown, action, children }: Props) {
  const found = useGames();
  const { label, life } = games[game];
  const best = found?.runs[game].best ?? 0;
  const muted = found?.muted;
  return (
    <div className={styles.arcade} data-game={label} onPointerDown={onPointerDown}>
      {backdrop}
      <h1 className="hidden">{label}</h1>
      <header>
        <div className={styles.tabs}>
          {Object.values(games).map(({ href, label: name }) => (
            <Link key={href} href={href} aria-current={name === label ? "page" : undefined}>
              {name}
            </Link>
          ))}
        </div>
        <button className={styles.sound} aria-label="Sound" aria-pressed={!muted} onClick={() => mute(!muted)}>
          {muted ? "🔇" : "🔊"}
        </button>
      </header>
      <div className={styles.stats}>
        {found && (
          <>
            <span className={styles.lives} role="img" aria-label={`${lives} of ${allLives} lives left`}>
              {Array.from({ length: allLives }, (_, i) => (
                <i key={`${i} ${i < lives}`} data-lost={i >= lives || undefined}>
                  {life}
                </i>
              ))}
            </span>
            <span className={styles.score} data-best={(best > 0 && score > best) || undefined}>
              <b key={score}>{score}</b>
              <span className="hidden"> points</span>
              {best > 0 && <span>🏆 {Math.max(best, score)}</span>}
            </span>
          </>
        )}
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

/** Only ever for a flawless go, the kind that wins a life back. */
export function Confetti({ after }: { after: number }) {
  return (
    <div className={styles.confetti} aria-hidden>
      {Array.from({ length: 54 }, (_, i) => {
        const [angle, far] = [i * 2.4, 5 + ((i * 7) % 13)];
        return (
          <i
            key={i}
            data-shape={i % 3}
            style={{
              "--x": `${Math.cos(angle) * far}rem`,
              "--y": `${Math.sin(angle) * far - 3}rem`,
              background: ["#ffd23e", "#ff7f9f", "#5df2b0", "#7cc4ff", "#ff9a2e", "#c9a2ff"][i % 6],
              animationDelay: `${after + (i % 7) * 0.03}s`,
            } as React.CSSProperties}
          />
        );
      })}
    </div>
  );
}
