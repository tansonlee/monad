import type { Bank } from "@/lib/changes";

const retirement = /ira|roth|401|403|457|keogh|pension|retirement|thrift/;

/** Net worth in a few parts that always add up to it. */
export function netWorthParts<T extends Pick<Bank["accounts"][number], "type" | "subtype">>(all: T[]) {
  const parts = new Map(["💵 Cash", "📈 Invested", "🌴 Retirement", "📦 Other", "💳 Owed"].map((name) => [name, [] as T[]]));
  for (const account of all) {
    const { type, subtype } = account;
    const name =
      type === "credit" || type === "loan"
        ? "💳 Owed"
        : type === "depository"
          ? "💵 Cash"
          : retirement.test(subtype ?? "")
            ? "🌴 Retirement"
            : type === "investment" || type === "brokerage"
              ? "📈 Invested"
              : "📦 Other";
    parts.get(name)!.push(account);
  }
  return [...parts].filter(([, some]) => some.length > 0);
}
