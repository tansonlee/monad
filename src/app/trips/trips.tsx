"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { openOver } from "@/components/dialog";
import { Go } from "@/components/go";
import { Scene } from "@/components/scene";
import { itemsOf, useStore } from "@/components/store";
import type { Trip } from "@/lib/changes";
import { flag, nameCountry } from "@/lib/countries";
import { nameSpan, precisionOf, today as findToday } from "@/lib/dates";
import { costOf, type Item } from "@/lib/items";
import { categories } from "@/lib/sorting";
import { dollars, wholeDollars } from "../money/dollars";
import { ItemRow } from "../money/item";
import money from "../money/money.module.css";
import { Sheet } from "../money/sheet";
import { AddPurchases, EditTrip } from "./edit";
import { WorldMap } from "./map";
import styles from "./trips.module.css";

/** Where you've been, or the trip in the address. */
export function Trips() {
  const params = useSearchParams();
  const { data } = useStore();
  const [added, setAdded] = useState(0);
  if (!data.money) return <Scene title="Trips" />;
  const items = itemsOf(data.money);
  const trips = data.money.trips ?? [];
  const trip = trips.find(({ id }) => String(id) === params.get("trip"));
  return (
    <div className={money.page}>
      {trip ? (
        <OneTrip trip={trip} items={items.filter((item) => item.trip?.id === trip.id)} />
      ) : (
        <AllTrips trips={trips} items={items} country={params.get("country") ?? ""} added={added} />
      )}
      {params.has("edit") && <EditTrip trip={trip} onAdd={() => setAdded(added + 1)} />}
      {params.has("add") && trip && <AddPurchases trip={trip} items={items} />}
      <Sheet />
    </div>
  );
}

const flags = ({ countries }: Trip) => countries.map(flag).join("");
const daysUntil = (day: string, today: string) => Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);

function AllTrips({ trips, items, country, added }: { trips: Trip[]; items: Item[]; country: string; added: number }) {
  const today = findToday();
  const been = new Set(trips.filter(({ start }) => start <= today).flatMap(({ countries }) => countries));
  const picked = trips.some(({ countries }) => countries.includes(country)) ? country : "";
  const years = [...Map.groupBy(trips.filter(({ countries }) => !picked || countries.includes(picked)), ({ start }) => start.slice(0, 4))];
  const cost = (some: Trip[]) => costOf(items.filter((item) => some.some(({ id }) => id === item.trip?.id)));
  return (
    <>
      <Scene title="Trips">
        <span className={styles.bag}>🧳</span>
        {added > 0 && (
          <span key={added} aria-hidden className={styles.sky}>
            <i>🦋</i>
          </span>
        )}
      </Scene>
      <WorldMap been={been} trips={trips} picked={picked} />
      <div className={styles.count}>
        {picked ? (
          <>
            <b>
              {flag(picked)} {nameCountry(picked)}
            </b>
            <Go href="/trips">Show all</Go>
          </>
        ) : (
          <>
            <span>
              <b>{been.size}</b> {been.size === 1 ? "country" : "countries"} so far
            </span>
            <button onClick={() => openOver("edit", "new")}>+ Add a trip</button>
          </>
        )}
      </div>
      {trips.length === 0 && <p className={money.quiet}>Add anywhere you’ve been, however long ago.</p>}
      {years.map(([year, some]) => (
        <section key={year}>
          <h2 className={styles.year}>
            {year} <span>{cost(some) !== 0 && wholeDollars(cost(some))}</span>
          </h2>
          <ul>
            {some.map((trip) => {
              const { id, name, countries, start, end } = trip;
              const precision = precisionOf(start, end);
              return (
                <li key={id}>
                  <Go href={`/trips?trip=${id}`} className={`${money.line} ${styles.trip}`} onClick={toTop}>
                    <span aria-hidden>{flag(countries[0])}</span>
                    <span>
                      {name}
                      <small>
                        {precision === "year" ? "Some time that year" : nameSpan(start, end).replace(/,? \d{4}$/, "")}
                        {start > today && ` · in ${daysUntil(start, today) === 1 ? "1 day" : `${daysUntil(start, today)} days`}`}
                        {countries.length > 1 && ` · ${flags(trip)}`}
                      </small>
                    </span>
                    <span>{cost([trip]) !== 0 && wholeDollars(cost([trip]))}</span>
                  </Go>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

/** On a phone the page scrolls inside main. */
function toTop() {
  window.scrollTo(0, 0);
  document.querySelector("main")?.scrollTo(0, 0);
}

/** One trip, and everything you added to it. */
function OneTrip({ trip, items }: { trip: Trip; items: Item[] }) {
  const { id, name, countries, start, end } = trip;
  const today = findToday();
  const bought = items.filter(({ amount }) => amount < 0).length;
  const parts = [...Map.groupBy(items, ({ category }) => category)]
    .map(([category, some]) => ({ category: category ?? "Not sorted", icon: category ? categories[category] : "🌰", cost: costOf(some) }))
    .filter(({ cost }) => cost > 0)
    .sort((a, b) => b.cost - a.cost);
  return (
    <>
      <Scene title={name}>
        <span className={styles.bag}>{flags(trip)}</span>
      </Scene>
      <div className={styles.count}>
        <Go href="/trips" onClick={toTop}>
          ← Trips
        </Go>
        <button onClick={() => openOver("edit", String(id))}>Edit</button>
      </div>
      <p className={money.quiet}>
        {countries.map(nameCountry).join(", ")} · {nameSpan(start, end)}
      </p>
      <p className={money.worth}>{dollars(costOf(items))}</p>
      <p className={money.quiet}>
        {bought ? `${start > today ? "so far" : "in all"}, from ${bought} ${bought === 1 ? "purchase" : "purchases"}` : "Nothing added yet"}
      </p>
      {parts.length > 0 && (
        <>
          <div className={styles.split} aria-hidden>
            {parts.map(({ category, cost }, i) => (
              <i key={category} style={{ flexGrow: cost, opacity: Math.max(0.25, 1 - i * 0.2) }} />
            ))}
          </div>
          <ul className={styles.parts}>
            {parts.map(({ category, icon, cost }) => (
              <li key={category}>
                {icon} {category} {wholeDollars(cost)}
              </li>
            ))}
          </ul>
        </>
      )}
      <button className={styles.main} onClick={() => openOver("add", "1")}>
        Add purchases
      </button>
      <ul>
        {items.map((item) => (
          <ItemRow key={item.id} item={item} today={today} tripId={id} />
        ))}
      </ul>
    </>
  );
}
