import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { dayOf, homeTimeZone } from "@/lib/dates";
import { searcher } from "@/lib/search";
import { allCategories } from "@/lib/sorting";
import { listItems, toSort } from "@/lib/transactions";
import { nameOf } from "../bars";
import { ItemRow } from "../item";
import styles from "../money.module.css";
import { Shell } from "../shell";
import { Filter } from "./filter";

const pageSize = 100;

export default function Transactions({ searchParams }: PageProps<"/money/transactions">) {
  return (
    <Suspense fallback={<Shell at="/money/transactions" />}>
      <List searchParams={searchParams} />
    </Suspense>
  );
}

async function List({ searchParams }: Pick<PageProps<"/money/transactions">, "searchParams">) {
  await requireUser();
  const [params, items] = await Promise.all([searchParams, listItems()]);
  const text = (name: string) => (typeof params[name] === "string" ? params[name] : "");
  const [search, month, category, sort] = [text("search"), text("month"), text("category"), text("sort")];
  const matches = searcher(search);
  const found = items.filter(
    (item) =>
      matches(item) &&
      item.countsOn.startsWith(month) &&
      (!category || (category === "unsorted" ? item.state === "unsorted" : item.category === category)),
  );
  if (sort !== "date") found.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)); // Already newest first.
  const shown = params.all ? found : found.slice(0, pageSize);
  const today = dayOf(new Date(), homeTimeZone);
  return (
    <Shell at="/money/transactions" waiting={toSort(items).waiting.length}>
      <Form key={`${search}|${month}|${category}|${sort}`} action="/money/transactions" className={styles.search}>
        <input name="search" type="search" placeholder="Name, price, date…" aria-label="Search" defaultValue={search} />
        <Filter name="month" aria-label="Month" defaultValue={month}>
          <option value="">Any month</option>
          {[...new Set(items.flatMap(({ countsOn }) => [countsOn.slice(0, 4), countsOn.slice(0, 7)]))].sort().reverse().map((value) => (
            <option key={value} value={value}>
              {value.length === 4 ? `All of ${value}` : nameOf(value, { month: "short", year: "numeric" })}
            </option>
          ))}
        </Filter>
        <Filter name="category" aria-label="Category" defaultValue={category}>
          <option value="">Everything</option>
          <option value="unsorted">Not sorted</option>
          {allCategories.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </Filter>
        <Filter name="sort" aria-label="Sort by" defaultValue={sort}>
          <option value="">Largest</option>
          <option value="date">Newest</option>
        </Filter>
      </Form>
      {found.length === 0 && <p className={styles.quiet}>Nothing here.</p>}
      <ul>
        {shown.map((item) => (
          <ItemRow key={item.id} item={item} today={today} />
        ))}
      </ul>
      {shown.length < found.length && (
        <p className={styles.quiet}>
          <Link href={{ pathname: "/money/transactions", query: { search, month, category, sort, all: 1 } }}>
            Show all {found.length}
          </Link>
        </p>
      )}
    </Shell>
  );
}
