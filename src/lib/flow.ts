import type { Month } from "./transactions";

/** What a band is, which decides its look. `of` picks its transactions: a category, state, move or "401k". */
type Band = { name: string; kind: "spend" | "rent" | "moved" | "plain" | "unsorted" | "rest"; cents: number; of?: string };
type Placed = Band & { room: number; path: string };

const height = 240; // Of all the money, in pixels at the default text size.
const sum = (bands: Band[]) => bands.reduce((total, band) => total + band.cents, 0);

/** A month's money, in on the left and out on the right. Both sides always add up to the same cents. */
function balance(month: Month, paidIn: number): { into: Band[]; out: Band[] } {
  const into: Band[] = [];
  const out: Band[] = [];
  // Positive amounts went out. Anything that came out negative really came in, so it changes sides.
  const add = (amount: number, band: Omit<Band, "cents">, whenIn: string) => {
    const cents = Math.round(amount * 100);
    if (cents > 0) out.push({ ...band, cents });
    if (cents < 0) into.push({ ...band, name: whenIn, cents: -cents });
  };
  add(-month.income, { name: "Income reversed", kind: "plain", of: "Income" }, "Income");
  for (const { category, spent } of month.spending) {
    add(spent, { name: category, kind: "spend", of: category }, `${category} refunds`);
  }
  add(month.rent, { name: "Rent", kind: "rent", of: "Rent" }, "Rent refunds");
  // Goes straight from your pay to your 401k, so it's on both sides.
  add(-paidIn, { name: "401k", kind: "plain", of: "401k" }, "Pay to 401k");
  add(month.invested + paidIn, { name: "Invested", kind: "moved", of: "invested" }, "From investments");
  add(month.elsewhere, { name: "Moved out", kind: "moved", of: "elsewhere" }, "Moved in");
  add(-month.unsortedIn, { name: "Not sorted", kind: "unsorted", of: "unsorted" }, "Not sorted");
  add(month.unsortedOut, { name: "Not sorted", kind: "unsorted", of: "unsorted" }, "Not sorted");
  add((sum(into) - sum(out)) / 100, { name: "Left over", kind: "rest" }, "Over income");
  return { into, out };
}

/** Lays the bands out, each with room for its label however thin it is. `paidIn` is what went into a 401k. */
export function moneyFlow(month: Month, paidIn = 0) {
  const { into, out } = balance(month, paidIn);
  const total = sum(out);
  if (!total) return null;

  const rows = (bands: Band[], least: number) =>
    bands.map((band) => {
      const size = (band.cents / total) * height;
      return { band, size, room: Math.max(least, size + 6) };
    });
  const left = rows(into, 44);
  const right = rows(out, 28);
  const tall = (side: { room: number }[]) => side.reduce((all, row) => all + row.room, 0);
  const whole = Math.max(tall(left), tall(right), height);

  // Both sides meet at a trunk in the middle, because nobody can say which money paid for what.
  const place = (side: typeof left, edge: number, trunk: number): Placed[] => {
    let y = (whole - tall(side)) / 2;
    let t = (whole - height) / 2;
    return side.map(({ band, size, room }) => {
      const at = y + (room - size) / 2;
      const thick = Math.max(size, 1.5);
      const mid = (edge + trunk) / 2;
      const path = `M${edge} ${at}C${mid} ${at} ${mid} ${t} ${trunk} ${t}v${thick}C${mid} ${t + thick} ${mid} ${at + thick} ${edge} ${at + thick}Z`;
      y += room;
      t += size;
      return { ...band, room, path };
    });
  };
  return {
    height: whole,
    trunk: { y: (whole - height) / 2, height },
    into: place(left, 0, 32),
    out: place(right, 100, 34),
  };
}
