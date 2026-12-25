import { Go, go } from "@/components/go";
import type { Contribution } from "@/lib/money";
import { searcher } from "@/lib/search";
import { allCategories } from "@/lib/sorting";
import type { Item } from "@/lib/items";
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
  month: string; // Or a year.
  params: URLSearchParams;
  children?: React.ReactNode;
};

function pick(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  go(`/money?${new URLSearchParams([...new FormData(event.currentTarget)] as [string, string][])}`);
}

/** The month's transactions. Searching looks at all of them. */
export function Search({ items, contributions, today, month, params, children }: Props) {
  const text = (name: string) => params.get(name) ?? "";
  const [search, category] = [text("search").trim(), text("category")];
  // Newest first, until you open a month, a year or a category.
  const usual = text("month") || category ? "amount" : "date";
  const sort = text("sort") || usual;
  const paidIn =
    ["invested", "401k"].includes(category) && !search ? contributions.filter(({ date }) => date.startsWith(month)) : [];
  const matches = searcher(search);
  const found = items.filter(
    (item) =>
      (search || item.countsOn.startsWith(month)) &&
      matches(item) &&
      (!category || [item.category, item.state, item.move].some((value) => value === category)),
  );
  // What you spent comes before money in.
  if (sort === "amount") found.sort((a, b) => Number(a.amount > 0) - Number(b.amount > 0) || Math.abs(b.amount) - Math.abs(a.amount));
  const shown = params.has("all") ? found : found.slice(0, pageSize);
  return (
    <section id="transactions">
      <Revealed key={`${month}|${category}`} now={Boolean(category)}>
        Transactions
        {children}
      </Revealed>
      <form key={[month, search, category, sort].join("|")} className={styles.search} onSubmit={pick}>
        <input type="hidden" name="month" value={text("month")} />
        <input name="search" type="search" placeholder="Search all time" aria-label="Search" defaultValue={search} />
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
        {/* The usual order is blank, so only picking the other one is remembered. */}
        <Filter name="sort" aria-label="Sort by" defaultValue={sort === usual ? "" : sort}>
          <option value={usual === "date" ? "" : "date"}>Newest first</option>
          <option value={usual === "amount" ? "" : "amount"}>Largest first</option>
        </Filter>
      </form>
      {found.length + paidIn.length === 0 && <p className={styles.quiet}>Nothing here.</p>}
      {paidIn.length > 0 && <Contributions items={paidIn} today={today} />}
      <ul>
        {shown.map((item) => (
          <ItemRow key={item.id} item={item} today={today} />
        ))}
      </ul>
      {shown.length < found.length && (
        <p className={styles.quiet}>
          <Go href={`/money?${new URLSearchParams({ ...Object.fromEntries(params), all: "1" })}`}>
            Show all {found.length}
          </Go>
        </p>
      )}
    </section>
  );
}
