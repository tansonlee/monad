import Link from "next/link";
import { shortDollars } from "./dollars";
import styles from "./money.module.css";

export const nameOf = (month: string, options: Intl.DateTimeFormatOptions = { month: "long" }) =>
  new Date(`${month}-01`).toLocaleDateString("en", { ...options, timeZone: "UTC" });

type Props = {
  label: string;
  /** `upper` is how much of the amount gets the second shade, on top. */
  bars: { month: string; amount: number; upper?: number; about: string }[];
  thisMonth: string;
  /** A month, or a year for all of its bars. */
  selected?: string;
  /** What tapping a bar does. Otherwise it opens that month in Spending. */
  onPick?: (month: string) => void;
};

/** One bar for each month. This month has a sprout, because it's still growing. */
export function Bars({ label, bars, thisMonth, selected, onPick }: Props) {
  const biggest = Math.max(1, ...bars.map((bar) => bar.amount));
  const height = (amount: number) => `${(Math.max(0, amount) / biggest) * 7}rem`;
  return (
    <ol className={styles.bars} aria-label={label} data-amounts={Boolean(onPick) || undefined}>
      {bars.map(({ month, amount, upper = 0, about }) => {
        const current = selected && month.startsWith(selected) ? "true" : undefined;
        const text = `${nameOf(month, { month: "long", year: "numeric" })}: ${about}`;
        const bar = (
          <>
            <small>{amount !== 0 && shortDollars(amount)}</small>
            {month === thisMonth && <span aria-hidden>🌱</span>}
            {upper > 0 && <i data-upper style={{ height: height(upper) }} />}
            <i style={{ height: height(amount - upper) }} />
            <b>
              {nameOf(month, { month: "narrow" })}
              <span>{nameOf(month, { month: "short" }).slice(1)}</span>
            </b>
          </>
        );
        return (
          <li key={month}>
            {onPick ? (
              <button aria-current={current} aria-label={text} title={text} onClick={() => onPick(month)}>
                {bar}
              </button>
            ) : (
              <Link
                href={`/money?month=${month}`}
                scroll={false}
                aria-current={current}
                aria-label={text}
                title={text}
              >
                {bar}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
