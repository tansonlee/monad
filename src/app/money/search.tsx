import Form from "next/form";
import Link from "next/link";
import type { Contribution } from "@/lib/money";
import { searcher } from "@/lib/search";
import { allCategories } from "@/lib/sorting";
import type { Item } from "@/lib/transactions";
import { nameOf } from "./bars";
import { Filter } from "./filter";
import { Contributions, ItemRow, Revealed } from "./item";
import styles from "./money.module.css";

const pageSize = 100;

/** What the diagram shows besides categories. */
const groups = { unsorted: "Not sorted", invested: "Invested", "401k": "Pay to 401k", elsewhere: "Moved in or out" };

type Props = {
  items: Item[]; // Newest first.
  contributions: Contribution[];
  today: string;
  params: Record<string, string | string[] | undefined>;
  children?: React.ReactNode;
};

/** Every transaction. Shows the last 7 days until you search or pick a category, which looks at all of them. */
export function Search({ items, contributions, today, params, children }: Props) {
  const text = (name: string) => (typeof params[name] === "string" ? params[name] : "");
  const [month, search, category, sort] = [text("month"), text("search").trim(), text("category"), text("sort")];
  const narrowed = Boolean(search || category);
  const when = narrowed && text("when") === "any" ? "" : text("when");
  const weekAgo = new Date(Date.parse(today) - 6 * 86_400_000).toISOString().slice(0, 10);
  const inTime = (item: Item) =>
    when ? when === "any" || item.countsOn.startsWith(when) : narrowed || item.date >= weekAgo;
  const paidIn =
    ["invested", "401k"].includes(category) && !search ? contributions.filter(({ date }) => date.startsWith(when)) : [];
  const matches = searcher(search);
  const found = items.filter(
    (item) =>
      inTime(item) &&
      matches(item) &&
      (!category || [item.category, item.state, item.move].some((value) => value === category)),
  );
  if (sort === "amount") found.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  const shown = params.all ? found : found.slice(0, pageSize);
  return (
    <section id="transactions">
      <Revealed key={`${when}|${category}`} now={Boolean(category)}>
        Transactions
        {children}
      </Revealed>
      <Form key={[month, search, when, category, sort].join("|")} action="/money" scroll={false} className={styles.search}>
        {month && <input type="hidden" name="month" value={month} />}
        <input name="search" type="search" placeholder="Name, price, date…" aria-label="Search" defaultValue={search} />
        <Filter name="when" aria-label="When" defaultValue={when}>
          <option value="">{narrowed ? "Any time" : "Last 7 days"}</option>
          {!narrowed && <option value="any">Any time</option>}
          {[...new Set(items.flatMap(({ countsOn }) => [countsOn.slice(0, 4), countsOn.slice(0, 7)]))].sort().reverse().map((value) => (
            <option key={value} value={value}>
              {value.length === 4 ? `All of ${value}` : nameOf(value, { month: "short", year: "numeric" })}
            </option>
          ))}
        </Filter>
        <Filter name="category" aria-label="Category" defaultValue={category}>
          <option value="">Everything</option>
          {Object.entries(groups).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
          {allCategories.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </Filter>
        <Filter name="sort" aria-label="Sort by" defaultValue={sort}>
          <option value="">Newest</option>
          <option value="amount">Largest</option>
        </Filter>
      </Form>
      {found.length + paidIn.length === 0 && <p className={styles.quiet}>Nothing here.</p>}
      {paidIn.length > 0 && <Contributions items={paidIn} today={today} />}
      <ul>
        {shown.map((item) => (
          <ItemRow key={item.id} item={item} today={today} />
        ))}
      </ul>
      {shown.length < found.length && (
        <p className={styles.quiet}>
          <Link href={{ pathname: "/money", query: { month, search, when, category, sort, all: 1 } }} scroll={false}>
            Show all {found.length}
          </Link>
        </p>
      )}
    </section>
  );
}
