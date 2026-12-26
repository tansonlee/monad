import { useEffect, useRef, useState } from "react";
import { change } from "@/components/store";
import { newId, type Trip } from "@/lib/changes";
import { findCountries, flag, nameCountry } from "@/lib/countries";
import { lastDayOf, precisionOf, today as findToday } from "@/lib/dates";
import type { Item } from "@/lib/items";
import { searcher } from "@/lib/search";
import { ItemRow } from "../money/item";
import money from "../money/money.module.css";
import { close, Dialog } from "../money/sheet";
import { allCountries } from "./map";
import styles from "./trips.module.css";

const Title = ({ children, done }: { children: string; done: string }) => (
  <div className={styles.title}>
    <h2 id="sheet-title" tabIndex={-1}>
      {children}
    </h2>
    <button type="button" onClick={close}>
      {done}
    </button>
  </div>
);

const months = Array.from({ length: 12 }, (_, i) => new Date(2000, i).toLocaleDateString("en", { month: "long" }));

/** Adds a trip, or changes one. */
export function EditTrip({ trip, onAdd }: { trip?: Trip; onAdd: () => void }) {
  const today = findToday();
  const [countries, setCountries] = useState(trip?.countries ?? []);
  const [typed, setTyped] = useState("");
  const [precision, setPrecision] = useState(trip ? precisionOf(trip.start, trip.end) : "days");
  const [start, setStart] = useState(trip?.start ?? "");
  const [sure, setSure] = useState(false);
  const country = useRef<HTMLInputElement>(null);
  const found = findCountries(allCountries.filter((code) => !countries.includes(code)), typed);

  function add(code: string) {
    setCountries([...countries, code]);
    setTyped("");
    country.current?.setCustomValidity("");
    country.current?.focus();
  }
  function save(form: FormData) {
    // If you typed one but didn't tap it, that's the one you meant.
    const all = [...countries, ...(found.length === 1 ? found : [])];
    if (!all.length) {
      country.current!.setCustomValidity("Pick a country from the list");
      return country.current!.reportValidity();
    }
    const [year, month] = [String(form.get("year")), String(form.get("month"))];
    const span = {
      days: () => [String(form.get("start")), String(form.get("end"))],
      month: () => [`${year}-${month}-01`, lastDayOf(`${year}-${month}`)],
      year: () => [`${year}-01-01`, `${year}-12-31`],
    }[precision]();
    const values = { name: String(form.get("name")).trim(), countries: all, start: span[0], end: span[1] };
    change({ type: "saveTrip", trip: { id: trip?.id ?? newId(), ...values } });
    if (!trip) onAdd();
    close();
  }

  return (
    <Dialog>
      {/* Not an action, which would clear what you typed. */}
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          save(new FormData(event.currentTarget));
        }}
      >
        <Title done="Cancel">{trip ? "Edit trip" : "New trip"}</Title>
        <label>
          Name
          <input name="name" required pattern=".*\S.*" maxLength={100} defaultValue={trip?.name} placeholder="Lisbon" autoComplete="off" />
        </label>
        <label>
          Countries
          <input
            ref={country}
            value={typed}
            onChange={(event) => {
              event.target.setCustomValidity("");
              setTyped(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !typed) return;
              event.preventDefault();
              if (found.length) add(found[0]);
            }}
            placeholder="Start typing"
            autoComplete="off"
          />
        </label>
        <div className={styles.chips}>
          {countries.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed
              aria-label={`Remove ${nameCountry(code)}`}
              onClick={() => setCountries(countries.filter((each) => each !== code))}
            >
              {flag(code)} {nameCountry(code)} ✕
            </button>
          ))}
          {found.map((code) => (
            <button key={code} type="button" onClick={() => add(code)}>
              {flag(code)} {nameCountry(code)}
            </button>
          ))}
          {typed.trim() && !found.length && <span>No country by that name.</span>}
        </div>
        <fieldset>
          <legend>When</legend>
          <div className={styles.chips}>
            {(["days", "month", "year"] as const).map((each) => (
              <button key={each} type="button" aria-pressed={each === precision} onClick={() => setPrecision(each)}>
                {{ days: "Exact days", month: "Just the month", year: "Just the year" }[each]}
              </button>
            ))}
          </div>
          <div className={styles.when}>
            {precision === "days" ? (
              <>
                <input type="date" name="start" aria-label="First day" required value={start} onChange={(event) => setStart(event.target.value)} />
                <input key={trip ? "" : start} type="date" name="end" aria-label="Last day" required min={start} defaultValue={trip?.end ?? start} />
              </>
            ) : (
              <>
                {precision === "month" && (
                  <select name="month" aria-label="Month" defaultValue={(start || today).slice(5, 7)}>
                    {months.map((name, i) => (
                      <option key={name} value={String(i + 1).padStart(2, "0")}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}
                <input type="number" name="year" aria-label="Year" required min={1900} max={2100} defaultValue={(start || today).slice(0, 4)} />
              </>
            )}
          </div>
        </fieldset>
        <button className={styles.main}>{trip ? "Save" : "Add trip"}</button>
        {trip && (
          <button
            type="button"
            className={styles.remove}
            onClick={() => {
              if (!sure) return setSure(true);
              change({ type: "removeTrip", id: trip.id });
              close();
            }}
          >
            {sure ? "Tap again to delete. Its purchases stay in Money" : "Delete trip"}
          </button>
        )}
      </form>
    </Dialog>
  );
}

const most = 50;

/** Finds purchases from any time, and ticks the ones that were for this trip. */
export function AddPurchases({ trip, items }: { trip: Trip; items: Item[] }) {
  const [search, setSearch] = useState("");
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => box.current?.focus(), []);
  // A payback goes wherever its purchase does.
  const found = search.trim() ? items.filter((item) => !item.paysBack).filter(searcher(search)) : [];
  return (
    <Dialog>
      <Title done="Done">Add purchases</Title>
      <input
        ref={box}
        type="search"
        aria-label="Search purchases"
        placeholder="“hotel”, “air” or “may 3”"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {!search.trim() ? (
        <p className={money.quiet}>Search everything you’ve bought, from any time. Tap what was for this trip.</p>
      ) : (
        !found.length && <p className={money.quiet}>Nothing matches.</p>
      )}
      <ul className={styles.found}>
        {found.slice(0, most).map((item) => {
          const on = item.trip?.id === trip.id;
          const onChange = () => change({ type: "setTrip", id: item.id, tripId: on ? null : trip.id });
          return <ItemRow key={item.id} item={item} today={findToday()} tripId={trip.id} tick={{ on, onChange }} />;
        })}
      </ul>
      {found.length > most && <p className={money.quiet}>These are the newest {most}. Add a word to narrow it down.</p>}
    </Dialog>
  );
}
