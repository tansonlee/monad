"use client";

import { useOptimistic, useState } from "react";
import { useSave } from "@/components/use-save";
import type { Item } from "@/lib/transactions";
import { acceptGuesses, resetItem } from "../actions";
import { Details, Editor } from "../item";
import styles from "../money.module.css";

type Props = { items: Item[]; done: number; today: string };
type Last = { ids: string[]; text: string; madeRule: boolean };

/** Works like a todo list: say what each one was and it's gone, saving in the background. */
export function Sorter({ items, done, today }: Props) {
  // Comes back by itself if saving fails.
  const [gone, remove] = useOptimistic<string[], string[]>([], (all, ids) => [...all, ...ids]);
  const [picked, setPicked] = useState<string | null>(); // Undefined opens the first; null opens none.
  const [last, setLast] = useState<Last>();
  const { failed, save } = useSave();

  const left = items.filter((item) => !gone.includes(item.id));
  const guesses = left.filter((item) => item.state === "guess");
  const open = picked === undefined ? left.find((item) => item.state === "unsorted")?.id : picked;
  const acorns = done + items.length - left.length;

  function finish(ids: string[], text: string, work: () => Promise<void>, madeRule = false) {
    setPicked(undefined);
    setLast({ ids, text, madeRule });
    save(async () => {
      remove(ids);
      await work();
    });
  }

  function undo({ ids, madeRule }: Last) {
    setLast(undefined);
    save(async () => {
      for (const id of ids) await resetItem(id, madeRule);
    });
  }

  return (
    <>
      <div className={styles.progress}>
        {/* An acorn for everything you've sorted. */}
        <div className={styles.jar} role="img" aria-label={`${acorns} sorted`}>
          {Array.from({ length: Math.min(acorns, 24) }, (_, i) => (
            <span key={i}>🌰</span>
          ))}
        </div>
        <p role="status">
          {left.length ? `${left.length} to go` : "All sorted ✨"}
          <small>{failed ? "That didn’t save. Please try again." : last?.text}</small>
        </p>
        {last && !failed && <button onClick={() => undo(last)}>Undo</button>}
      </div>
      <ul>
        {left.map((item) => (
          <li key={item.id} className={styles.item}>
            <div className={styles.todo}>
              {item.state === "guess" && (
                <button
                  className={styles.check}
                  aria-label={`${item.category} is right for ${item.name}`}
                  onClick={() => finish([item.id], `${item.name}: ${item.category}`, () => acceptGuesses([item.id]))}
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
                onSave={(work, label, madeRule) => finish([item.id], `${item.name}: ${label}`, work, madeRule)}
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
            finish(ids, `${ids.length} guesses accepted`, () => acceptGuesses(ids));
          }}
        >
          All {guesses.length} guesses look right
        </button>
      )}
    </>
  );
}
