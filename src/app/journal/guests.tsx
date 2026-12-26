"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Dialog, openOver, Title } from "@/components/dialog";
import { Mo } from "@/components/mo";
import { change } from "@/components/store";
import styles from "./journal.module.css";

type Props = { day: string; here: string[]; people: string[] };

/** Who came by that day. Tap it to change who's there. */
export function Guests(props: Props) {
  const isOpen = useSearchParams().has("guests");
  const { here } = props;
  return (
    <>
      <button
        className={styles.came}
        aria-haspopup="dialog"
        aria-label={here.length ? `Who came by: ${here.join(", ")}` : undefined}
        onClick={() => openOver("guests", "1")}
      >
        {here.length ? here.map((name) => <span key={name} style={colourOf(name)}><Mo mood="happy" />{name}</span>) : "+ Who came by?"}
      </button>
      {isOpen && <Picker {...props} />}
    </>
  );
}

/** Today's guests along the top, then who else it could be: `people` is everyone, most seen first. */
function Picker({ day, here, people }: Props) {
  const [typed, setTyped] = useState("");
  const row = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLInputElement>(null);

  const name = typed.trim();
  const isSame = (each: string) => each.toLowerCase() === name.toLowerCase();
  const isKnown = people.some(isSame);
  const found = people.filter((each) => each.toLowerCase().startsWith(name.toLowerCase()));
  const others = found.filter((each) => !here.includes(each)).slice(0, 10);

  const save = (item: string, on: boolean) => change({ type: "tick", day, area: "People", item, on });
  function add(who: string) {
    if (!here.includes(who)) save(who, true);
    if (typed) box.current!.focus({ preventScroll: true }); // Only then, so a tap doesn't bring up the keyboard.
    setTyped("");
    requestAnimationFrame(() => row.current?.scrollTo({ left: row.current.scrollWidth })); // Once they're in it.
  }

  return (
    <Dialog>
      <Title>Who came by?</Title>
      <div ref={row} className={`${styles.guests} ${styles.here}`}>
        {here.length ? here.map((who) => <Guest key={who} name={who} does="Send home" onTap={() => save(who, false)} />) : "Nobody yet. Tap who you saw."}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          // Someone you know, before someone new.
          if (name) add(people.find(isSame) ?? others[0] ?? found[0] ?? name);
        }}
      >
        <input
          ref={box}
          className={styles.find}
          value={typed}
          maxLength={60}
          placeholder="Find or add someone"
          aria-label="Find or add someone"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="words"
          enterKeyHint="done"
          onChange={(event) => setTyped(event.target.value)}
        />
      </form>
      {/* Never empty, so nothing moves as you type. */}
      <h2>{others.length ? (name ? "Found" : "You see most") : isKnown ? "Already here" : "Someone new?"}</h2>
      <div className={styles.guests}>
        {others.map((who) => (
          <Guest key={who} name={who} does="Add" onTap={() => add(who)} />
        ))}
        {name && !isKnown && (
          <button className={styles.new} onClick={() => add(name)}>
            + Add {name}
          </button>
        )}
      </div>
    </Dialog>
  );
}

const Guest = ({ name, does, onTap }: { name: string; does: string; onTap: () => void }) => (
  <button aria-label={`${does} ${name}`} style={colourOf(name)} onClick={onTap}>
    <Mo mood="happy" />
    {name}
  </button>
);

/** Always the same for the same name, however it's typed: one of 24 hues, light or deep. */
function colourOf(name: string) {
  let mix = 2166136261;
  for (const letter of name.trim().toLowerCase().normalize("NFC")) mix = Math.imul(mix ^ letter.codePointAt(0)!, 16777619);
  mix = Math.imul(mix ^ (mix >>> 15), 0x2c1b3c6d);
  mix = (mix ^ (mix >>> 13)) >>> 0;
  return { "--mo": `oklch(${(mix >>> 8) % 2 ? 82 : 64}% 0.15 ${(mix % 24) * 15})` } as React.CSSProperties;
}
