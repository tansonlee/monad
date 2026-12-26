"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { change, itemsOf, useStore } from "@/components/store";
import { friendlyDate, homeTimeZone, today as findToday } from "@/lib/dates";
import { answer, findPurchases, type Item, isWaiting, questions, shareOf, undo } from "@/lib/items";
import type { Money, Trip } from "@/lib/changes";
import { flag } from "@/lib/countries";
import { allCategories, categories, type Category } from "@/lib/sorting";
import type { NewChange } from "@/lib/sync";
import { dollars } from "./dollars";
import styles from "./money.module.css";

// What's open is in the address, so the back button closes it.
const open = (href: string) => window.history.pushState({ sheet: true }, "", href);
export const openSort = () => open(`/money/sort${window.location.search}`);
/** Opens something over the page you're on, such as one transaction. */
export function openOver(what: "item" | "edit" | "add", id: string) {
  const { pathname, search } = window.location;
  open(`${pathname}?${new URLSearchParams([...new URLSearchParams(search), [what, id]])}`);
}
export function close() {
  if (window.history.state?.sheet) return window.history.back();
  // It was opened from outside, such as a notification.
  const params = new URLSearchParams(window.location.search);
  for (const what of ["item", "edit", "add"]) params.delete(what);
  window.history.replaceState(null, "", `${window.location.pathname.replace(/\/sort$/, "")}${params.size ? `?${params}` : ""}`);
}

/** Something you did, and how to take it back. `only` is the same answer without remembering it. */
type Done = { id: string; text: string; back: NewChange; only?: { made: NewChange; back: NewChange } };

/** What opens over Money: everything waiting, one question at a time, or one transaction to look at or change. */
export function Sheet() {
  const sorting = usePathname() === "/money/sort";
  const id = useSearchParams().get("item");
  const { money } = useStore().data;
  const [last, setLast] = useState<Done>();
  if (!money) return null;

  const items = itemsOf(money);
  const waiting = sorting && !id ? questions(items) : [];
  const item = items.find((each) => each.id === id);
  function takeBack({ id, back }: Done) {
    change(back);
    setLast(undefined);
    return id;
  }
  const said = last && (
    <>
      <span>{last.text}</span>
      {last.only && (
        <button
          onClick={() => {
            const { made, back } = last.only!;
            takeBack(last);
            change(made);
            setLast({ id: last.id, text: "Just this one", back });
          }}
        >
          Just this one
        </button>
      )}
    </>
  );
  if (item || waiting.length) {
    return <Panel key={id} {...{ money, items, item, waiting, said, setLast }} onUndo={last && (() => takeBack(last))} />;
  }
  return (
    last && (
      <div key={last.text} role="status" className={styles.toast} onAnimationEnd={() => setLast(undefined)}>
        {said}
        <button onClick={() => takeBack(last)}>Undo</button>
      </div>
    )
  );
}

type Props = {
  money: Money;
  items: Item[];
  item?: Item; // Or whatever is next in `waiting`.
  waiting: Item[];
  said: React.ReactNode;
  onUndo?: () => string;
  setLast: (last?: Done) => void;
};

function Panel({ money, items, item: chosen, waiting, said, onUndo, setLast }: Props) {
  const [first, setFirst] = useState<string>();
  const [skipped, setSkipped] = useState<string[]>([]);
  const [sorted, setSorted] = useState(0);
  const [view, setView] = useState<"purchases" | "search" | "categories">();
  const justAnswered = useRef(false);
  // What you did before opening it is no longer news.
  useEffect(() => setLast(undefined), [setLast]);

  const sorting = !chosen;
  const trips = money.trips ?? [];
  const item =
    chosen ?? waiting.find(({ id }) => id === first) ?? waiting.find(({ id }) => !skipped.includes(id)) ?? waiting[0];
  const today = findToday(homeTimeZone);
  const asks = isWaiting(item);
  // Money in is usually someone paying you back, unless it's a refund.
  const paidBack = item.amount > 0 && (item.person || item.state === "unsorted" || Boolean(item.paysBack));
  const shown = view ?? (paidBack ? "purchases" : "categories");
  const likely =
    item.lastPick ??
    (item.state === "guess" && item.category !== "Other" ? item.category
      : item.state === "unsorted" && item.amount < 0 && !item.person ? "Moved" : undefined);
  const visits = asks && !item.person ? items.filter((each) => each.place === item.place && isWaiting(each)) : [item];

  function next(id?: string) {
    setFirst(id);
    setView(undefined);
  }
  function finish(done: Done, made: NewChange, stay = false) {
    // The next question lands under your thumb, so a double tap mustn't answer it too.
    if (justAnswered.current) return;
    justAnswered.current = true;
    setTimeout(() => (justAnswered.current = false), 400);
    change(made);
    setLast(done);
    if (stay) return;
    if (!sorting || waiting.length === 1) return close();
    setSorted(sorted + 1);
    next();
  }
  function pick(category: Category) {
    const [made, only] = [answer(money, item, category), answer(money, item, category, true)];
    finish(
      {
        id: item.id,
        text: made.rule ? `${item.bankName}: ${category} from now on` : `${item.name}: ${category}`,
        back: undo(money, item.id, made),
        only: made.rule && { made: only, back: undo(money, item.id, only) },
      },
      made,
      !sorting && category === "Travel" && item.category !== "Travel" && trips.length > 0, // So you can pick the trip.
    );
  }
  function pay(purchase: Item) {
    finish(
      { id: item.id, text: `Paying back ${purchase.name}`, back: undo(money, item.id) },
      { type: "payBack", id: item.id, purchaseId: purchase.id },
    );
  }
  function skip() {
    const all = [...skipped, item.id];
    setSkipped(waiting.every(({ id }) => all.includes(id)) ? [item.id] : all);
    next();
  }

  return (
    <Dialog sorting={sorting}>
      <div className={styles.top}>
        {sorting && (
          <span role="img" aria-label={`${sorted} sorted, ${waiting.length} to go`}>
            {"🌱".repeat(Math.min(sorted, 6))}
            {"🌰".repeat(Math.min(waiting.length, 8))}
          </span>
        )}
        {waiting.length > 1 && <button onClick={skip}>Skip</button>}
        <button onClick={close} aria-label="Close">
          ✕
        </button>
      </div>
      {/* A new key moves the focus to the title. */}
      <div key={`${item.id} ${asks} ${shown}`} className={styles.question}>
        <h2 id="sheet-title" tabIndex={-1} ref={focus}>
          {item.name}
        </h2>
        {visits.slice(0, 3).map(({ id, amount, date, account }) => (
          <p key={id}>
            <b>
              {amount > 0 && "+"}
              {dollars(amount)}
            </b>{" "}
            · {friendlyDate(date, today)} · {account}
          </p>
        ))}
        {visits.length > 3 && <p>and {visits.length - 3} more</p>}
        <p>
          {item.description !== item.bankName && item.description}
          {item.kind && ` (${item.kind})`}
        </p>
        {item.paysBack && <p>Paying back {item.paysBack}</p>}
        {asks && likely && shown === "categories" && (
          <p>{item.lastPick ? `Last time: ${likely}` : likely === "Moved" ? "Your own account? Pick Moved" : `Probably ${likely}`}</p>
        )}
        {!sorting && !item.pending && !item.person && <p>A new category covers this one and new visits.</p>}
        {item.pending && <p>Still pending. You can change it once it clears.</p>}
        {!sorting && !item.pending && <Rename item={item} onSave={finish} />}
        {!sorting && !item.paysBack && (item.category === "Travel" || item.trip) && <PickTrip item={item} trips={trips} />}
        {!item.pending && shown === "categories" && item.amount > 0 && (
          <button onClick={() => setView("purchases")}>Someone paying you back?</button>
        )}
      </div>
      {!item.pending && shown === "categories" && (
        <div className={styles.chips} role="group" aria-label="Category">
          {allCategories
            .filter((category) => category !== "Income" || item.amount > 0)
            .map((category) => (
              <button
                key={category}
                aria-pressed={!asks && !item.paysBack && item.category === category}
                data-likely={(asks && likely === category) || undefined}
                onClick={() => pick(category)}
              >
                <span aria-hidden>{categories[category]}</span>
                {category}
              </button>
            ))}
        </div>
      )}
      {!item.pending && shown !== "categories" && (
        <Purchases key={shown} item={item} items={items} today={today} searching={shown === "search"} onPick={pay}>
          {shown === "search" ? (
            <button onClick={() => setView("purchases")}>‹ Back</button>
          ) : (
            <>
              <button onClick={() => setView("search")}>Another purchase</button>
              <button onClick={() => pick("Income")}>💵 Income</button>
              <button onClick={() => setView("categories")}>Something else</button>
            </>
          )}
        </Purchases>
      )}
      {sorting && (
        <div role="status" className={styles.said}>
          {said}
          {onUndo && (
            <button
              onClick={() => {
                next(onUndo());
                setSorted(Math.max(0, sorted - 1));
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </Dialog>
  );
}

const focus = (title: HTMLElement | null) => title?.focus({ preventScroll: true });

/** Comes up over the page. Needs a title with the id "sheet-title". */
export function Dialog({ sorting, children }: { sorting?: boolean; children: React.ReactNode }) {
  return (
    <dialog
      ref={useDialog()}
      className={styles.sheet}
      data-sorting={sorting || undefined}
      aria-labelledby="sheet-title"
      onClose={close}
      onClick={(event) => event.target === event.currentTarget && close()}
    >
      {children}
    </dialog>
  );
}

/** Opens it, keeps it above the keyboard, and gives the focus back afterwards. */
function useDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    focus(dialog.querySelector("h2"));
    const view = window.visualViewport!;
    const fit = () => dialog.style.setProperty("--keyboard", `${Math.max(0, window.innerHeight - view.height - view.offsetTop)}px`);
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
      focus(opener?.isConnected && opener !== document.body ? opener : document.querySelector("main a[aria-current]"));
    };
  }, []);
  return ref;
}

const share = [, "The same amount", "Half of", "A third of", "A quarter of"];

type PurchasesProps = {
  item: Item;
  items: Item[];
  today: string;
  searching: boolean;
  onPick: (purchase: Item) => void;
  children: React.ReactNode;
};

/** What a payback could be for: the three likeliest, or whatever you search for. */
function Purchases({ item, items, today, searching, onPick, children }: PurchasesProps) {
  const [search, setSearch] = useState("");
  const found = findPurchases(items, item, search);
  return (
    <>
      {searching && (
        <input
          type="search"
          aria-label="Find the purchase"
          placeholder="Name, price or date"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          autoFocus
        />
      )}
      <ul className={styles.purchases}>
        {(searching ? found : found.slice(0, 3)).map((purchase) => {
          const parts = shareOf(purchase, item);
          const price = dollars(-purchase.amount);
          return (
            <li key={purchase.id}>
              <button onClick={() => onPick(purchase)}>
                {purchase.category && `${categories[purchase.category]} `}
                {purchase.name}
                <small>
                  {parts === 1 ? share[1] : parts ? `${share[parts]} ${price}` : price} · {friendlyDate(purchase.date, today)}
                </small>
              </button>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className={styles.quiet}>No purchases found from 90 days before to a week after.</p>}
      <div className={styles.others}>{children}</div>
    </>
  );
}

/** The trip it was for, with the nearest ones first. */
function PickTrip({ item, trips }: { item: Item; trips: Trip[] }) {
  if (!trips.length) return null;
  const far = ({ start }: Trip) => Math.abs(Date.parse(start) - Date.parse(item.date));
  return (
    <label className={styles.trip}>
      Trip
      <select
        value={item.trip?.id ?? ""}
        onChange={(event) => change({ type: "setTrip", id: item.id, tripId: Number(event.target.value) || null })}
      >
        <option value="">None</option>
        {trips
          .toSorted((a, b) => far(a) - far(b))
          .map(({ id, name, countries, start }) => (
            <option key={id} value={id}>
              {flag(countries[0])} {name}, {start.slice(0, 4)}
            </option>
          ))}
      </select>
    </label>
  );
}

function Rename({ item, onSave }: { item: Item; onSave: (done: Done, made: NewChange) => void }) {
  const [renaming, setRenaming] = useState(false);
  if (!renaming) return <button onClick={() => setRenaming(true)}>Rename this one</button>;
  return (
    <form
      action={(form) => {
        const to = String(form.get("name")).trim();
        const back = { type: "rename", id: item.id, to: item.name === item.bankName ? "" : item.name } as const;
        onSave({ id: item.id, text: `Renamed to ${to || item.bankName}`, back }, { type: "rename", id: item.id, to });
      }}
    >
      <input name="name" aria-label="Name" defaultValue={item.name} placeholder={item.bankName} maxLength={100} autoFocus />
      <button>Save</button>
    </form>
  );
}
