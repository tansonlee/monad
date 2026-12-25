"use client";

import { useState } from "react";
import { change, itemsOf, useStore } from "@/components/store";
import { friendlyDate } from "@/lib/dates";
import { findPurchases, type Item } from "@/lib/items";
import type { Contribution } from "@/lib/money";
import { allCategories, categories } from "@/lib/sorting";
import type { NewChange } from "@/lib/sync";
import { dollars } from "./dollars";
import styles from "./money.module.css";

export function Details({ item, today }: { item: Item; today: string }) {
  return (
    <>
      <span>
        {item.name}
        <small>
          {friendlyDate(item.date, today)} · {item.account}
          {item.pending && " · Pending"}
          {" · "}
          {item.category ? `${categories[item.category]} ${item.category}` : "Not sorted"}
          {item.state === "guess" && "?"}
          {item.paysBack && `, paying back ${item.paysBack}`}
        </small>
      </span>
      <span className={item.amount > 0 ? styles.in : undefined}>
        {item.amount > 0 && "+"}
        {dollars(item.amount)}
      </span>
    </>
  );
}

/** A transaction in a list. Tap it to change what it was. */
export function ItemRow({ item, today }: { item: Item; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <li className={styles.item}>
      <button className={styles.line} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Details item={item} today={today} />
      </button>
      {open && (
        <Editor
          item={item}
          today={today}
          onSave={(made) => {
            change(made);
            setOpen(false);
          }}
        />
      )}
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

type EditorProps = {
  item: Item;
  today: string;
  onSave: (made: NewChange, label: string, madeRule: boolean) => void;
};

/** Says what a transaction was: a category or, for money in, the purchase it pays back. */
export function Editor({ item, today, onSave }: EditorProps) {
  const [always, setAlways] = useState(false);
  return (
    <div className={styles.editor}>
      <Rename item={item} />
      <dl className={styles.facts}>
        {item.description && (
          <div>
            <dt>On your statement</dt>
            <dd>{item.description}</dd>
          </div>
        )}
        {item.kind && (
          <div>
            <dt>Plaid says</dt>
            <dd>{item.kind}</dd>
          </div>
        )}
      </dl>
      {item.amount > 0 && (
        <Purchases
          item={item}
          today={today}
          onPick={(purchase) => onSave({ type: "payBack", id: item.id, purchaseId: purchase.id }, `pays back ${purchase.name}`, false)}
        />
      )}
      <div className={styles.chips} role="group" aria-label="Category">
        {allCategories
          .filter((category) => category !== "Income" || item.amount > 0)
          .map((category) => (
            <button
              key={category}
              aria-pressed={item.category === category}
              data-last={item.lastPick === category || undefined}
              onClick={() => onSave({ type: "sort", id: item.id, category, always }, category, always)}
            >
              <span aria-hidden>{categories[category]}</span>
              {category}
            </button>
          ))}
      </div>
      <label>
        <input type="checkbox" checked={always} onChange={(event) => setAlways(event.target.checked)} />
        Always do this for “{groupOf(item)}”
      </label>
      {item.state === "yours" && (
        <button className={styles.reset} onClick={() => onSave({ type: "reset", id: item.id, alsoRule: item.rule }, "reset", false)}>
          {item.rule ? `Stop always using ${item.category}` : "Undo my choice"}
        </button>
      )}
    </div>
  );
}

/** What everything from the same place is called, even if this one has its own name. */
const groupOf = (item: Item) => (item.renamedAll ? item.name : item.bankName);

function Rename({ item }: { item: Item }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button className={styles.reset} onClick={() => setOpen(true)}>
        Rename
      </button>
    );
  }
  return (
    <form
      className={styles.rename}
      action={(form) => {
        change({ type: "rename", id: item.id, to: String(form.get("name")).trim(), always: form.has("always") });
        setOpen(false);
      }}
    >
      <input name="name" aria-label="Name" defaultValue={item.name} placeholder={item.bankName} maxLength={100} autoFocus />
      <button>Save</button>
      <label>
        <input type="checkbox" name="always" defaultChecked={item.renamedAll} />
        Rename everything from “{groupOf(item)}”
      </label>
    </form>
  );
}

type PurchasesProps = { item: Item; today: string; onPick: (purchase: Item) => void };

function Purchases({ item, today, onPick }: PurchasesProps) {
  const [search, setSearch] = useState("");
  const { money } = useStore().data;
  const found = money && findPurchases(itemsOf(money), item, search);

  return (
    <div>
      <label>
        Paying you back for something?
        <input type="search" value={search} placeholder="Name, price or date" onChange={(event) => setSearch(event.target.value)} />
      </label>
      <div className={styles.purchases}>
        {found?.map((purchase) => (
          <button key={purchase.id} className={styles.line} onClick={() => onPick(purchase)}>
            <Details item={purchase} today={today} />
          </button>
        ))}
        {found?.length === 0 && <p className={styles.quiet}>No purchases found from 90 days before to a week after.</p>}
      </div>
      <p className={styles.quiet}>Or something else:</p>
    </div>
  );
}
