"use client";

import { useState } from "react";
import type { Contribution } from "@/lib/money";
import type { Item } from "@/lib/items";
import { Bars, nameOf } from "../bars";
import { wholeDollars } from "../dollars";
import { Contributions, Picked } from "../item";
import styles from "../money.module.css";

type Props = {
  months: { month: string; invested: number }[];
  items: Item[];
  contributions: Contribution[];
  today: string;
};

/** What went into investments each month, from your bank and from your pay. Tap a bar for its transactions. */
export function Invested({ months, items, contributions, today }: Props) {
  const [picked, setPicked] = useState<string>();
  const thisMonth = today.slice(0, 7);
  const paidIn = (month: string) => contributions.filter(({ date }) => date.startsWith(month));
  const bars = months.map(({ month, invested }) => {
    const upper = paidIn(month).reduce((sum, { amount }) => sum + amount, 0);
    const amount = invested + upper;
    return {
      month,
      amount,
      upper,
      about: `${wholeDollars(amount)} invested${month === thisMonth ? " so far" : ""}${upper ? `, ${wholeDollars(upper)} in your 401k` : ""}`,
    };
  });
  const lastYear = bars.slice(0, 12);
  return (
    <section>
      <h2>
        Invested each month
        <span>
          {wholeDollars(lastYear.reduce((sum, { amount }) => sum + amount, 0))} in the last {lastYear.length} months
        </span>
      </h2>
      {bars.some(({ upper }) => upper) && (
        <p className={styles.legend}>
          <i /> From your bank <i data-upper /> 401k
        </p>
      )}
      <Bars
        label="Money put into investments by month"
        bars={bars}
        thisMonth={thisMonth}
        selected={picked}
        onPick={(month) => setPicked(month === picked ? undefined : month)}
      />
      {picked && (
        <Picked
          key={picked}
          title={`${nameOf(picked, { month: "long", year: "numeric" })}: ${bars.find(({ month }) => month === picked)?.about}`}
          items={items.filter((item) => item.countsOn.startsWith(picked))}
          today={today}
        >
          <Contributions items={paidIn(picked)} today={today} />
        </Picked>
      )}
    </section>
  );
}
