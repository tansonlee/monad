import type { Item } from "@/lib/items";

type Match = (item: Item) => boolean;

const months = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2000, i)).toLocaleDateString("en", { month: "long", timeZone: "UTC" }).toLowerCase(),
);
const two = (number: string | number) => String(number).padStart(2, "0");
/** "oct" and "october" are 10. */
const monthOf = (word: string) => months.findIndex((month) => word === month || word === month.slice(0, 3)) + 1;

const textOf = (item: Item) =>
  [item.name, item.bankName, item.description, item.account, item.accountName, item.trip?.name, item.category ?? "not sorted", item.kind].join("\n").toLowerCase();
const wholeWord = (item: Item, word: string) => textOf(item).split(/[^\w.-]+/).includes(word);

/**
 * Finds transactions by name, statement text, account, trip, category, price or date. Every word has to match, in any order:
 * "coffee oct", "amex 6.26", "oct 21", "10/21/2026".
 */
export function searcher(search: string): Match {
  const words = search.toLowerCase().replace(/(?<=\d),(?=\d{3}(\D|$))/g, "").replace(/[$,]/g, " ").split(/\s+/).filter(Boolean);
  const matches: Match[] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const month = monthOf(word);
    const slash = word.match(/^(\d{1,2})\/(\d{1,2})(?:\/(?:20)?(\d{2}))?$/);
    if (month && /^\d{1,2}$/.test(words[i + 1] ?? "")) {
      const day = `-${two(month)}-${two(words[++i])}`;
      matches.push((item) => item.date.endsWith(day));
    } else if (month) {
      matches.push((item) => item.date.slice(5, 7) === two(month) || wholeWord(item, word));
    } else if (slash) {
      const day = `${slash[3] ? `20${slash[3]}` : ""}-${two(slash[1])}-${two(slash[2])}`;
      matches.push((item) => item.date.endsWith(day));
    } else if (/^\d{4}-\d{2}(-\d{2})?$/.test(word)) {
      matches.push((item) => item.date.startsWith(word));
    } else if (/^[+-]?\d*\.?\d+$/.test(word)) {
      // "20" finds $20.00 to $20.99, and "20.5" only $20.50.
      const price = Math.abs(Number(word));
      const exact = word.includes(".");
      matches.push((item) => {
        const amount = Math.abs(item.amount);
        return (exact ? amount : Math.floor(amount)) === price || item.date.startsWith(`${word}-`) || wholeWord(item, word);
      });
    } else {
      matches.push((item) => textOf(item).includes(word));
    }
  }
  return (item) => matches.every((match) => match(item));
}
