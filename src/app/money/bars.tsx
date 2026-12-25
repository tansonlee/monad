"use client";

import { useEffect, useRef, useState } from "react";
import { Go } from "@/components/go";
import { shortDollars } from "./dollars";
import styles from "./money.module.css";

export const nameOf = (month: string, options: Intl.DateTimeFormatOptions = { month: "long" }) =>
  new Date(`${month}-01`).toLocaleDateString("en", { ...options, timeZone: "UTC" });

/** How many months show at once on a laptop. The styles say so too, and show 6 on a phone. */
const wide = 12;

type Props = {
  label: string;
  /** Newest first. `upper` is how much of the amount gets the second shade, on top. */
  bars: { month: string; amount: number; upper?: number; about: string }[];
  thisMonth: string;
  /** A month, or a year for all of its bars. */
  selected?: string;
  /** Where tapping a bar goes, or what it does. */
  linkTo?: (month: string) => string;
  onPick?: (month: string) => void;
};

/**
 * One bar for each month, on a strip that slides. It runs from right to left, so it starts at the newest and stays put
 * when older months arrive. Heights compare with every month there is, so they don't change as it slides.
 */
export function Bars({ label, bars, thisMonth, selected, linkTo, onPick }: Props) {
  const strip = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState(0); // How many months it has slid.
  const years = [...new Set(bars.map(({ month }) => month.slice(0, 4)))];
  const biggest = Math.max(1, ...bars.map((bar) => bar.amount));
  const height = (amount: number) => (amount > 0 ? `max(2px, ${(amount / biggest) * 7}rem)` : 0);

  // Slides just far enough to show what's selected. scrollIntoView() could move the whole page too.
  useEffect(() => {
    const chosen = [...strip.current!.querySelectorAll("[aria-current]")].map((bar) => bar.getBoundingClientRect());
    if (!chosen.length) return;
    const { left, right } = strip.current!.getBoundingClientRect();
    const { width } = chosen[0];
    const first = Math.floor((chosen.at(-1)!.left - left) / width + 0.1);
    const last = Math.ceil((chosen[0].right - right) / width - 0.1);
    const months = [first, 0, last].sort((a, b) => a - b)[1]; // Zero if it's in view, or else the shorter way.
    strip.current!.scrollBy({ left: months * width });
  }, [selected]);

  const slide = (by: number) => strip.current!.scrollBy({ left: (by * strip.current!.clientWidth) / 2 });

  return (
    <div className={styles.bars} data-amounts={Boolean(onPick) || undefined}>
      {bars.length > wide && (
        <>
          <button aria-label="Earlier months" disabled={back + wide >= bars.length} onClick={() => slide(-1)}>
            ‹
          </button>
          <button aria-label="Later months" disabled={back === 0} onClick={() => slide(1)}>
            ›
          </button>
        </>
      )}
      <div
        ref={strip}
        role="group"
        aria-label={label}
        onScroll={({ currentTarget: { scrollLeft, scrollWidth } }) =>
          setBack(Math.round((-scrollLeft / scrollWidth) * bars.length))
        }
      >
        {years.map((year) => (
          <div key={year}>
            <ol aria-label={year}>
              {bars
                .filter(({ month }) => month.startsWith(year))
                .map(({ month, amount, upper = 0, about }) => {
                  const text = `${nameOf(month, { month: "long", year: "numeric" })}: ${about}`;
                  const props = {
                    "aria-current": selected && month.startsWith(selected) ? ("true" as const) : undefined,
                    "aria-label": text,
                    title: text,
                  };
                  const bar = (
                    <>
                      <small>{amount !== 0 && shortDollars(amount)}</small>
                      {month === thisMonth && <span aria-hidden>🌱</span>}
                      {upper > 0 && <i data-upper style={{ height: height(upper) }} />}
                      <i style={{ height: height(amount - upper) }} />
                      <b>{nameOf(month, { month: "short" })}</b>
                    </>
                  );
                  return (
                    <li key={month}>
                      {linkTo ? (
                        <Go href={linkTo(month)} {...props}>
                          {bar}
                        </Go>
                      ) : (
                        <button onClick={() => onPick?.(month)} {...props}>
                          {bar}
                        </button>
                      )}
                    </li>
                  );
                })}
            </ol>
            <span aria-hidden>{year}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
