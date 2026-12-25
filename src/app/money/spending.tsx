"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Go } from "@/components/go";
import { itemsOf, useStore } from "@/components/store";
import { homeTimeZone, today as findToday } from "@/lib/dates";
import { allMonths, questions, shiftMonth, summarise } from "@/lib/items";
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
  const previous = isYear ? "" : shiftMonth(month.month, -1);

  const months = allMonths(items, thisMonth);
  const years = [...new Set(months.map(({ month }) => month.slice(0, 4)))].reverse();
  const bars = months.map(({ month, spent, rent, unsorted }) => ({
    month,
    amount: spent,
    about: `${wholeDollars(spent)} spent${month === thisMonth ? " so far" : ""}, plus ${wholeDollars(rent)} rent${unsorted ? `, ${unsorted} not sorted` : ""}`,
  }));

  const search = (params.get("search") ?? "").trim();
  const picked = search ? "" : (params.get("category") ?? ""); // A search covers more than this month.
  const [opened, sort] = [params.get("month"), params.get("sort")];
  // If you picked how to sort, that stays on wherever you go.
  const linkTo = (to: Record<string, string>) => `/money?${new URLSearchParams({ ...to, ...(sort && { sort }) })}`;
  const open = (month: string) => linkTo({ month });
  // Filters the list at the bottom to one thing, or clears it if it's already on.
  const filter = (category: string) =>
    linkTo({ ...(opened && { month: opened }), ...(category !== picked && { category }) });

  return (
    <Shell at="/money" waiting={questions(items).length}>
      {banks.some(({ connection }) => connection?.error) && (
        <p className={styles.quiet}>
          <Link href="/money/worth">A bank couldn’t update. See Banks in Worth.</Link>
        </p>
      )}
      <Bars
        label="Spending by month, without rent"
        bars={bars}
        selected={month.month}
        thisMonth={thisMonth}
        linkTo={open}
      />
      <section>
        <h2>
          {isYear ? `All of ${year}` : nameOf(month.month, { month: "long", year: "numeric" })}
          <span className={styles.months}>
            {isYear ? (
              years.length > 1 &&
              years.map((each) => (
                <Go key={each} href={open(each)} aria-current={each === year || undefined}>
                  {each}
                </Go>
              ))
            ) : (
              <>
                <Go href={open(year)}>All of {year}</Go>
                {inData(previous) && (
                  <Go href={open(previous)} aria-label="Previous month">
                    ←
                  </Go>
                )}
                {!current && (
                  <Go href={open(shiftMonth(month.month, 1))} aria-label="Next month">
                    →
                  </Go>
                )}
              </>
            )}
          </span>
        </h2>
        {/* Rent barely changes, so it's kept out of the total and the bars. */}
        <p className={styles.spent}>
          {wholeDollars(month.spent)} spent{current && " so far"}
        </p>
        {month.unsorted > 0 && (
          <p className={styles.quiet}>
            <Go href={filter("unsorted")}>
              {month.unsorted} not sorted
            </Go>
            {month.toPeople > 0 && `. ${wholeDollars(month.toPeople)} to people already counts.`}
          </p>
        )}
      </section>
      <Flow
        month={month}
        paidIn={contributions.reduce((sum, { date, amount }) => sum + (date.startsWith(month.month) ? amount : 0), 0)}
        picked={picked}
        linkTo={filter}
      />
      <Search items={items} contributions={contributions} today={today} month={month.month} params={params}>
        <CatchUp banks={banks} />
      </Search>
    </Shell>
  );
}
