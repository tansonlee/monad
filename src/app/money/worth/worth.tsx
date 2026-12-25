"use client";

import { itemsOf, useStore } from "@/components/store";
import { homeTimeZone, today as findToday } from "@/lib/dates";
import { yearTo } from "@/lib/items";
import { netWorthParts } from "@/lib/worth";
import { Banks } from "../banks";
import { dollars, wholeDollars } from "../dollars";
import { Invested } from "./invested";
import styles from "../money.module.css";
import { Shell } from "../shell";

const total = (accounts: { balance: number }[]) => accounts.reduce((sum, account) => sum + account.balance, 0);

export function Worth() {
  const { money } = useStore().data;
  if (!money) return <Shell at="/money/worth" />;
  const { banks, days, contributions } = money;
  const items = itemsOf(money);
  const accounts = banks.flatMap((bank) => bank.accounts.map((account) => ({ ...account, bank: bank.name })));
  const today = findToday(homeTimeZone);
  const months = yearTo(today.slice(0, 7), items);
  const investments = items
    .filter((item) => item.move === "invested" && item.countsOn >= months[0].month)
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));

  return (
    <Shell at="/money/worth">
      {accounts.length > 0 && (
        <p className={styles.worth}>
          <small>Net worth</small>
          {wholeDollars(total(accounts))}
        </p>
      )}
      {days.length > 1 && <Chart days={days} />}
      {netWorthParts(accounts).map(([name, some]) => (
        <details key={name} className={styles.part}>
          <summary className={styles.line}>
            <span>{name} ▾</span>
            <span>{wholeDollars(total(some))}</span>
          </summary>
          <ul>
            {some.map((account) => (
              <li key={account.id} className={styles.line}>
                <span>
                  {account.name}
                  <small>
                    {account.bank}
                    {account.mask && ` •••• ${account.mask}`}
                  </small>
                </span>
                <span>{dollars(account.balance)}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
      {investments.length + contributions.length > 0 && (
        <Invested months={months} items={investments} contributions={contributions} today={today} />
      )}
      <Banks banks={banks} real={money.real} />
    </Shell>
  );
}

function Chart({ days }: { days: { day: string; total: number }[] }) {
  const totals = days.map((day) => day.total);
  const low = Math.min(...totals);
  const range = Math.max(...totals) - low || 1;
  const [first, last] = [days[0], days[days.length - 1]].map(({ day }) => Date.parse(day));
  const points = days.map(
    ({ day, total }) => `${((Date.parse(day) - first) / (last - first)) * 100},${40 - ((total - low) / range) * 40}`,
  );
  return (
    <svg className={styles.chart} viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={`Net worth since ${days[0].day}`}>
      {/* A hill, with its sides and bottom out of sight. */}
      <polygon points={`-2,60 -2,${points[0].split(",")[1]} ${points.join(" ")} 102,${points.at(-1)!.split(",")[1]} 102,60`} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
