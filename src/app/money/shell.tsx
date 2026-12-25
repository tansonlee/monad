"use client";

import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Scene } from "@/components/scene";
import styles from "./money.module.css";
import { openSort, Sheet } from "./sheet";

const tabs = {
  "/money": "Spending",
  "/money/worth": "Worth",
};

type Props = { at: keyof typeof tabs; waiting?: number; children?: ReactNode };

/** The title and tabs. Transactions waiting to be sorted lie on the ground as acorns, and tapping them starts. */
export function Shell({ at, waiting = 0, children }: Props) {
  return (
    <div className={styles.page}>
      <Scene title="Money">
        {waiting > 0 && (
          <button className={styles.sort} aria-haspopup="dialog" onClick={openSort}>
            <span aria-hidden>{"🌰".repeat(Math.min(waiting, 5))}</span> Sort <b>{waiting}</b>
          </button>
        )}
      </Scene>
      <div className={styles.tabs}>
        {Object.entries(tabs).map(([href, label]) => (
          <Link key={href} href={href} aria-current={href === at ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </div>
      {children}
      <Suspense>
        <Sheet />
      </Suspense>
    </div>
  );
}
