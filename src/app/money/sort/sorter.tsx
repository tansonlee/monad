"use client";

import Link from "next/link";
import { useState } from "react";
import { change, itemsOf, useStore } from "@/components/store";
import { homeTimeZone, today as findToday } from "@/lib/dates";
import { toSort } from "@/lib/items";
import type { NewChange } from "@/lib/sync";
import { Details, Editor } from "../item";
import styles from "../money.module.css";
import { Shell } from "../shell";

type Last = { ids: string[]; text: string; madeRule: boolean };

/** Works like a todo list: say what each one was and it's gone. */
export function Sorter() {
  const { money } = useStore().data;
  const [picked, setPicked] = useState<string | null>(); // Undefined opens the first; null opens none.
  const [last, setLast] = useState<Last>();
  if (!money) return <Shell at="/money" />;

  const today = findToday(homeTimeZone);
  const { waiting: left, done: acorns } = toSort(itemsOf(money));
  const guesses = left.filter((item) => item.state === "guess");
  const open = picked === undefined ? left.find((item) => item.state === "unsorted")?.id : picked;

  function finish(ids: string[], text: string, made: NewChange, madeRule = false) {
    setPicked(undefined);
    setLast({ ids, text, madeRule });
    change(made);
  }

  function undo({ ids, madeRule }: Last) {
    setLast(undefined);
    for (const id of ids) change({ type: "reset", id, alsoRule: madeRule });
  }

  return (
    <Shell at="/money">
      <div className={styles.progress}>
        {/* An acorn for everything you've sorted. */}
        <div className={styles.jar} role="img" aria-label={`${acorns} sorted`}>
          {Array.from({ length: Math.min(acorns, 24) }, (_, i) => (
            <span key={i}>🌰</span>
          ))}
        </div>
        <p role="status">
          {left.length ? `${left.length} to go` : "All sorted ✨"}
          <small>{last?.text}</small>
        </p>
        {last && <button onClick={() => undo(last)}>Undo</button>}
      </div>
      <ul>
        {left.map((item) => (
          <li key={item.id} className={styles.item}>
            <div className={styles.todo}>
              {item.state === "guess" && (
                <button
                  className={styles.check}
                  aria-label={`${item.category} is right for ${item.name}`}
                  onClick={() => finish([item.id], `${item.name}: ${item.category}`, { type: "accept", ids: [item.id] })}
                >
                  ✓
                </button>
              )}
              <button
                className={styles.line}
                aria-expanded={open === item.id}
                onClick={() => setPicked(open === item.id ? null : item.id)}
              >
                <Details item={item} today={today} />
              </button>
            </div>
            {open === item.id && (
              <Editor
                item={item}
                today={today}
                onSave={(made, label, madeRule) => finish([item.id], `${item.name}: ${label}`, made, madeRule)}
              />
            )}
          </li>
        ))}
      </ul>
      {guesses.length > 1 && (
        <button
          className={styles.primary}
          onClick={() => {
            const ids = guesses.map((item) => item.id);
            finish(ids, `${ids.length} guesses accepted`, { type: "accept", ids });
          }}
        >
          All {guesses.length} guesses look right
        </button>
      )}
      {left.length === 0 && (
        <p className={styles.quiet}>
          <Link href="/money">Back to your spending</Link>
        </p>
      )}
    </Shell>
  );
}
