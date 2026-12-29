"use client";

import { useState } from "react";
import { openOver } from "@/components/dialog";
import { flag } from "@/lib/countries";
import { friendlyDate, shiftDay } from "@/lib/dates";
import type { Item } from "@/lib/items";
import type { Contribution } from "@/lib/money";
import { categories, isSpending } from "@/lib/sorting";
import { dollars } from "./dollars";
import styles from "./money.module.css";

type RowProps = {
  item: Item;
  today: string;
  /** The trip whose page this is on, so it needn't say so. */
  tripId?: number;
  /** For ticking it, instead of opening it. */
  tick?: { on: boolean; onChange: () => void };
};

/** A transaction in a list. Tap it to change what it was. */
export function ItemRow({ item, today, tripId, tick }: RowProps) {
  const isNew = item.first && item.state === "sure" && isSpending(item.category) && item.date >= shiftDay(today, -14);
  return (
    <li className={styles.item}>
      <button
        className={styles.line}
        {...(tick ? { "aria-pressed": tick.on, onClick: tick.onChange } : { "aria-haspopup": "dialog", onClick: () => openOver("item", item.id) })}
      >
        <span aria-hidden data-pending={item.pending || undefined}>
          {item.category ? categories[item.category] : "🌰"}
        </span>
        <span>
          {item.name}
          <small>
            <b>
              {item.category ?? "Not sorted"}
              {item.state === "guess" && "?"}
            </b>
            {" · "}
            {friendlyDate(item.date, today)} · {item.account}
            {item.pending && <span className="hidden"> · Pending</span>}
            {item.paysBack && ` · Paying back ${item.paysBack}`}
            {item.trip && item.trip.id !== tripId && ` · ${flag(item.trip.countries[0])} ${item.trip.name}`}
            {isNew && " · New place"}
          </small>
        </span>
        <span className={item.amount > 0 ? styles.in : undefined}>
          {item.amount > 0 && "+"}
          {dollars(item.amount)}
          {tick && <span aria-hidden> {tick.on ? "✅" : "⬜"}</span>}
        </span>
      </button>
    </li>
  );
}

const few = 8;

/** Transactions listed in place. Long lists start short, so what's below stays close. */
function ItemList({ items, today }: { items: Item[]; today: string }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul>
        {(all ? items : items.slice(0, few)).map((item) => (
          <ItemRow key={item.id} item={item} today={today} />
        ))}
      </ul>
      {items.length > few && (
        <button className={styles.more} onClick={() => setAll(!all)}>
          {all ? "Show fewer ▴" : `Show all ${items.length} ▾`}
        </button>
      )}
    </>
  );
}

// Only scrolls if it's out of sight.
const reveal = (title: HTMLElement | null) => title?.scrollIntoView({ block: "nearest", behavior: "smooth" });

/** 401k contributions. There's nothing to change about them. */
export function Contributions({ items, today }: { items: Contribution[]; today: string }) {
  return (
    <ul>
      {items.map(({ id, account, date, amount }) => (
        <li key={id} className={styles.line}>
          <span>
            401k contribution
            <small>
              {friendlyDate(date, today)} · {account}
            </small>
          </span>
          <span>{dollars(amount)}</span>
        </li>
      ))}
    </ul>
  );
}

/** A heading that comes into view, with room for what's under it. */
export const Revealed = ({ now, children }: { now: boolean; children: React.ReactNode }) => (
  <h2 className={styles.revealed} ref={now ? reveal : undefined}>
    {children}
  </h2>
);

type PickedProps = { title: string; items: Item[]; today: string; children?: React.ReactNode };

/** What you tapped in a chart, listed under it. Give it a key, so each one comes into view. */
export function Picked({ title, items, today, children }: PickedProps) {
  return (
    <div className={styles.picked}>
      <h2 ref={reveal}>{title}</h2>
      {children}
      <ItemList items={items} today={today} />
    </div>
  );
}
