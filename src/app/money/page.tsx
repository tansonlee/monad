import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { dayOf, homeTimeZone } from "@/lib/dates";
import { listBanks, listContributions } from "@/lib/money";
import { listItems, shiftMonth, summarise, toSort, yearTo } from "@/lib/transactions";
import { CatchUp } from "./banks";
import { Bars, nameOf } from "./bars";
import { wholeDollars } from "./dollars";
import { Flow } from "./flow";
import styles from "./money.module.css";
import { Search } from "./search";
import { Shell } from "./shell";

export default function Spending({ searchParams }: PageProps<"/money">) {
  return (
    <Suspense fallback={<Shell at="/money" />}>
      <Loaded searchParams={searchParams} />
    </Suspense>
  );
}

async function Loaded({ searchParams }: Pick<PageProps<"/money">, "searchParams">) {
  await requireUser();
  const [params, items, contributions, banks] = await Promise.all([
    searchParams,
    listItems(),
    listContributions(),
    listBanks(),
  ]);
  if (!items.length) {
    return (
      <Shell at="/money">
        <p className={styles.quiet}>
          Your spending appears here once <Link href="/money/worth">a bank is connected</Link>.
        </p>
      </Shell>
    );
  }

  const waiting = toSort(items).waiting.length;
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

  // Filters the list at the bottom to one thing from this month, or clears it if it's already on.
  const picked = params.when === month.month ? String(params.category ?? "") : "";
  const linkTo = (filter: string) =>
    `/money?${new URLSearchParams({
      month: month.month,
      ...(filter !== picked && { when: month.month, category: filter }),
      ...(params.sort && { sort: String(params.sort) }),
    })}`;

  return (
    <Shell at="/money">
      {banks.some(({ connection }) => connection?.error) && (
        <p className={styles.quiet}>
          <Link href="/money/worth">A bank couldn’t update. See Banks in Worth.</Link>
        </p>
      )}
      {waiting > 0 && (
        <Link href="/money/sort" className={styles.sort} aria-label={`Sort ${waiting} transactions`}>
          🪙 Sort <b>{waiting}</b>
        </Link>
      )}
      <Bars label="Spending by month, without rent" bars={bars} selected={month.month} thisMonth={thisMonth} />
      <section>
        <h2>
          {isYear ? year : nameOf(month.month, { month: "long", year: "numeric" })}
          <span className={styles.months}>
            {!isYear && (
              <Link href={`/money?month=${year}`} scroll={false}>
                All of {year}
              </Link>
            )}
            {inData(previous) && (
              <Link href={`/money?month=${previous}`} scroll={false} aria-label={isYear ? "Previous year" : "Previous month"}>
                ←
              </Link>
            )}
            {!current && (
              <Link href={`/money?month=${step(1)}`} scroll={false} aria-label={isYear ? "Next year" : "Next month"}>
                →
              </Link>
            )}
          </span>
        </h2>
        {/* Rent barely changes, so it's kept out of the total and the bars. */}
        <p className={styles.spent}>
          {wholeDollars(month.spent)} spent{current && " so far"}
        </p>
        {month.unsorted > 0 && (
          <p className={styles.quiet}>
            <Link href={linkTo("unsorted")} scroll={false}>
              {month.unsorted} not sorted, so not counted
            </Link>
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
