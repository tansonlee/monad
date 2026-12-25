import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./money.module.css";

const tabs = {
  "/money": "Spending",
  "/money/worth": "Worth",
};

/** The title and tabs. */
export function Shell({ at, children }: { at: keyof typeof tabs; children?: ReactNode }) {
  return (
    <div className={styles.page}>
      <h1>Money</h1>
      <div className={styles.tabs}>
        {Object.entries(tabs).map(([href, label]) => (
          <Link key={href} href={href} aria-current={href === at ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </div>
      {children}
    </div>
  );
}
