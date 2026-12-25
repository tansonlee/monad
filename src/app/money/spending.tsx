"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Go } from "@/components/go";
import { itemsOf, useStore } from "@/components/store";
import { homeTimeZone, today as findToday } from "@/lib/dates";
import { shiftMonth, summarise, toSort, yearTo } from "@/lib/items";
import { CatchUp } from "./banks";
import { Bars, nameOf } from "./bars";
import { wholeDollars } from "./dollars";
import { Flow } from "./flow";
import styles from "./money.module.css";
import { Search } from "./search";
import { Shell } from "./shell";

/** One month or year, picked by the address. */
export function Spending() {
  const params = useSearchParams();
  const { money } = useStore().data;
  if (!money) return <Shell at="/money" />;
  const { contributions, banks } = money;
  const items = itemsOf(money);
  if (!items.length) {
    return (
      <Shell at="/money">
        <p className={styles.quiet}>
          Your spending appears here once <Link href="/money/worth">a bank is connected</Link>.
        </p>
      </Shell>
    );
  }

  const today = findToday(homeTimeZone);
  const thisMonth = today.slice(0, 7);
  const firstMonth = items[items.length - 1].date.slice(0, 7);
  const asked = params.get("month") ?? "";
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

  // Filters the list at the bottom to one thing from this month, largest first, or clears it if it's already on.
  const picked = params.get("when") === month.month ? (params.get("category") ?? "") : "";
  const linkTo = (filter: string) =>
    `/money?${new URLSearchParams({
      month: month.month,
      ...(filter !== picked && { when: month.month, category: filter, sort: "amount" }),
    })}`;

  return (
    <Shell at="/money" waiting={toSort(items).waiting.length}>
      {banks.some(({ connection }) => connection?.error) && (
        <p className={styles.quiet}>
          <Link href="/money/worth">A bank couldn’t update. See Banks in Worth.</Link>
        </p>
      )}
      <Bars label="Spending by month, without rent" bars={bars} selected={month.month} thisMonth={thisMonth} />
      <section>
        <h2>
          {isYear ? year : nameOf(month.month, { month: "long", year: "numeric" })}
          <span className={styles.months}>
            {!isYear && (
              <Go href={`/money?month=${year}`}>
                All of {year}
              </Go>
            )}
            {inData(previous) && (
              <Go href={`/money?month=${previous}`} aria-label={isYear ? "Previous year" : "Previous month"}>
                ←
              </Go>
            )}
            {!current && (
              <Go href={`/money?month=${step(1)}`} aria-label={isYear ? "Next year" : "Next month"}>
                →
              </Go>
            )}
          </span>
        </h2>
        {/* Rent barely changes, so it's kept out of the total and the bars. */}
        <p className={styles.spent}>
          {wholeDollars(month.spent)} spent{current && " so far"}
        </p>
        {month.unsorted > 0 && (
          <p className={styles.quiet}>
            <Go href={linkTo("unsorted")}>
              {month.unsorted} not sorted, so not counted
            </Go>
          </p>
        )}
      </section>
      <Flow
        month={month}
        paidIn={contributions.reduce((sum, { date, amount }) => sum + (date.startsWith(month.month) ? amount : 0), 0)}
        picked={picked}
        linkTo={linkTo}
      />
      <Search items={items} contributions={contributions} today={today} params={params}>
        <CatchUp banks={banks} />
      </Search>
    </Shell>
  );
}
