import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { dayOf, homeTimeZone } from "@/lib/dates";
import { listContributions } from "@/lib/money";
import { listItems, shiftMonth, summarise, toSort, yearTo } from "@/lib/transactions";
import { Bars, nameOf } from "../bars";
import { wholeDollars } from "../dollars";
import styles from "../money.module.css";
import { Shell } from "../shell";
import { Flow } from "./flow";

export default function Spending({ searchParams }: PageProps<"/money/spending">) {
  return (
    <Suspense fallback={<Shell at="/money/spending" />}>
      <Loaded searchParams={searchParams} />
    </Suspense>
  );
}

async function Loaded({ searchParams }: Pick<PageProps<"/money/spending">, "searchParams">) {
  await requireUser();
  const [params, items, contributions] = await Promise.all([searchParams, listItems(), listContributions()]);
  const waiting = toSort(items).waiting.length;
  if (!items.length) {
    return (
      <Shell at="/money/spending">
        <p className={styles.quiet}>Your spending appears here once a bank is connected.</p>
      </Shell>
    );
  }

  const today = dayOf(new Date(), homeTimeZone);
  const thisMonth = today.slice(0, 7);
  const firstMonth = items[items.length - 1].date.slice(0, 7);
  const asked = String(params.month);
  const inData = (period: string) =>
    period >= firstMonth.slice(0, period.length) && period <= thisMonth.slice(0, period.length);
  const valid = /^\d{4}(-(0[1-9]|1[0-2]))?$/.test(asked) && inData(asked);
  const month = summarise(items, valid ? asked : thisMonth); // Or a whole year, such as "2026".
  const year = month.month.slice(0, 4);
  const isYear = month.month === year;
  const current = thisMonth.startsWith(month.month);
  const step = (by: number) => (isYear ? String(Number(year) + by) : shiftMonth(month.month, by));

  const previous = step(-1);

  // The last 12 months, or the 12 up to an older one.
  const last = isYear ? `${year}-12` : month.month;
  const end = last > shiftMonth(thisMonth, -12) ? thisMonth : last;
  const bars = yearTo(end, items).map(({ month, spent, rent, unsorted }) => ({
    month,
    amount: spent,
    about: `${wholeDollars(spent)} spent${month === thisMonth ? " so far" : ""}, plus ${wholeDollars(rent)} rent${unsorted ? `, ${unsorted} not sorted` : ""}`,
  }));

  const inMonth = items
    .filter((item) => item.countsOn.startsWith(month.month))
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));

  return (
    <Shell at="/money/spending" waiting={waiting}>
      <Bars label="Spending by month, without rent" bars={bars} selected={month.month} thisMonth={thisMonth} />
      <section>
        <h2>
          {isYear ? year : nameOf(month.month, { month: "long", year: "numeric" })}
          <span className={styles.months}>
            {!isYear && (
              <Link href={`/money/spending?month=${year}`} scroll={false}>
                All of {year}
              </Link>
            )}
            {inData(previous) && (
              <Link href={`/money/spending?month=${previous}`} scroll={false} aria-label={isYear ? "Previous year" : "Previous month"}>
                ←
              </Link>
            )}
            {!current && (
              <Link href={`/money/spending?month=${step(1)}`} scroll={false} aria-label={isYear ? "Next year" : "Next month"}>
                →
              </Link>
            )}
          </span>
        </h2>
        <p className={styles.spent}>
          {wholeDollars(month.spent)} spent{current && " so far"}
          {/* Rent barely changes, so it's kept out of the total and the bars. */}
          {month.rent !== 0 && (
            <small>
              + {wholeDollars(month.rent)} rent
            </small>
          )}
        </p>
        <p className={styles.quiet}>
          {wholeDollars(month.income)} came in
          {month.unsorted > 0 && (
            <>
              {" · "}
              <Link href={`/money/transactions?month=${month.month}&category=unsorted`}>{month.unsorted} not sorted, so not counted</Link>
            </>
          )}
        </p>
      </section>
      <Flow
        key={month.month}
        month={month}
        items={inMonth}
        contributions={contributions.filter(({ date }) => date.startsWith(month.month))}
        today={today}
      />
    </Shell>
  );
}
