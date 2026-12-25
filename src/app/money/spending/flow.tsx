"use client";

import { useState } from "react";
import { moneyFlow } from "@/lib/flow";
import type { Contribution } from "@/lib/money";
import { categories, type Category } from "@/lib/sorting";
import type { Item, Month } from "@/lib/transactions";
import { wholeDollars } from "../dollars";
import { Contributions, Picked } from "../item";
import styles from "../money.module.css";

type Props = { month: Month; items: Item[]; contributions: Contribution[]; today: string };

/** A Sankey diagram: what came in on the left, where it went on the right. The lists carry the same information. */
export function Flow({ month, items, contributions, today }: Props) {
  const [picked, setPicked] = useState<{ name: string; of: string }>();

  const flow = moneyFlow(
    month,
    contributions.reduce((sum, { amount }) => sum + amount, 0),
  );
  if (!flow) return null;
  const rem = (pixels: number) => `${pixels / 16}rem`;

  // Gone if you moved its last transaction elsewhere.
  const shown = [...flow.into, ...flow.out].some(({ name }) => name === picked?.name) ? picked : undefined;

  const labels = (bands: typeof flow.out, title: string) => (
    <ul aria-label={title}>
      {bands.map(({ name, kind, of, cents, room }) => {
        const icon = kind === "spend" || kind === "rent" ? categories[of as Category] : undefined;
        const text = (
          <>
            <span>
              {icon && <i aria-hidden>{icon} </i>}
              {name}
            </span>
            <span>{wholeDollars(cents / 100)}</span>
          </>
        );
        return (
          <li key={name} style={{ height: rem(room) }}>
            {of ? (
              <button
                aria-expanded={shown?.name === name}
                onClick={() => setPicked(shown?.name === name ? undefined : { name, of })}
              >
                {text}
              </button>
            ) : (
              <div>{text}</div>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <section>
      <h2>Where it went</h2>
      <div className={styles.flow}>
        {labels(flow.into, "Money in")}
        <svg viewBox={`0 0 100 ${flow.height}`} preserveAspectRatio="none" style={{ height: rem(flow.height) }} aria-hidden>
          {[...flow.into, ...flow.out].map(({ name, kind, of, path }, i) => (
            <path
              key={`${name}${i}`}
              d={path}
              data-kind={kind}
              vectorEffect="non-scaling-stroke"
              data-off={(shown && shown.name !== name) || undefined}
              onClick={of ? () => setPicked({ name, of }) : undefined}
            />
          ))}
          <rect x="32" y={flow.trunk.y} width="2" height={flow.trunk.height} />
        </svg>
        {labels(flow.out, "Money out")}
      </div>
      {shown && (
        <Picked
          key={shown.name}
          title={shown.name}
          items={items.filter(({ category, state, move }) => [category, state, move].includes(shown.of as Category))}
          today={today}
        >
          {["invested", "401k"].includes(shown.of) && <Contributions items={contributions} today={today} />}
        </Picked>
      )}
      <p className={styles.quiet}>
        Left over isn’t your bank balance: card purchases count when you buy, not when you pay the card.
      </p>
    </section>
  );
}
