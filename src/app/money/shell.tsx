import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./money.module.css";

const tabs = {
  "/money": "Worth",
  "/money/spending": "Spending",
  "/money/sort": "Sort",
};

/** The title and tabs. `waiting` is how many transactions need you. */
export function Shell({ at, waiting = 0, children }: { at: keyof typeof tabs | "/money/transactions"; waiting?: number; children?: ReactNode }) {
  return (
    <div className={styles.page}>
      <h1>Money</h1>
      <div className={styles.tabs}>
        {Object.entries(tabs).map(([href, label]) => (
          <Link key={href} href={href} aria-current={href === at ? "page" : undefined}>
            {label}
            {href === "/money/sort" && waiting > 0 && ` (${waiting})`}
          </Link>
        ))}
        <Link
          href="/money/transactions"
          aria-label="Search transactions"
          aria-current={at === "/money/transactions" ? "page" : undefined}
        >
          🔍
        </Link>
      </div>
      {children}
    </div>
  );
}
