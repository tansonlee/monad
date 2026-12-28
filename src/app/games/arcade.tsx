"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import styles from "./games.module.css";
import { allLives, type Game, mute, useGames } from "./runs";

const games: Record<Game, { href: string; label: string }> = {
  cut: { href: "/games", label: "One Cut" },
  timeline: { href: "/games/timeline", label: "Timeline" },
  roadtrip: { href: "/games/roadtrip", label: "Road Trip" },
  ducks: { href: "/games/ducks", label: "Ducks" },
};

type Props = {
  game: Game;
  lives?: number;
  score?: number;
  /** A headline, and at most one quiet line. */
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
  const { label } = games[game];
  const muted = found?.muted;
  const menu = `${game}-menu`;
  return (
    <div className={styles.arcade} data-game={label} onPointerDown={onPointerDown}>
      {backdrop}
      <header>
        <h1>
          <button className={styles.title} popoverTarget={menu} aria-label={`${label}. Change game`}>
            {label}
            <svg viewBox="0 0 12 8" aria-hidden>
              <path d="M1.5 1.5 6 6l4.5-4.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </h1>
        {score > 0 && (
          <b key={score} className={styles.score}>
            {score}
            <span className="hidden"> points</span>
          </b>
        )}
        {found && (
          <span className={styles.lives} role="img" aria-label={`${lives} of ${allLives} lives left`}>
            {Array.from({ length: allLives }, (_, i) => (
              <svg key={`${i} ${i < lives}`} data-lost={i >= lives || undefined} viewBox="0 0 24 22">
                <path d="M12 21.5C5 16.2 1 12.4 1 7.4A6 6 0 0 1 12 4.2 6 6 0 0 1 23 7.4C23 12.4 19 16.2 12 21.5Z" />
              </svg>
            ))}
          </span>
        )}
      </header>
      <div id={menu} popover="auto" className={styles.menu}>
        {Object.entries(games).map(([key, { href, label: name }]) => {
          const best = found?.runs[key as Game].best;
          return (
            <Link key={key} href={href} aria-current={key === game ? "page" : undefined} onClick={() => document.getElementById(menu)?.hidePopover()}>
              {name}
              {!!best && <small>Best {best}</small>}
            </Link>
          );
        })}
        <button aria-pressed={!muted} onClick={() => mute(!muted)}>
          Sound
          <small>{muted ? "Off" : "On"}</small>
        </button>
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
