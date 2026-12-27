"use client";

import { unstable_rethrow, usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { signIn } from "@/app/login/actions";
import { canLock, finishSignIn, lockNow, startSignIn, turnOff, turnOn, unlock, useIsLocked, useIsOn, watch } from "./lock";
import styles from "./reminders.module.css";
import { Scene } from "./scene";

/** Everything in the app goes inside. While it's locked, none of it is on the page at all. */
export function Lock({ children }: { children: ReactNode }) {
  const isLocked = useIsLocked();
  const signedIn = usePathname() !== "/login";
  useEffect(watch, []);
  return isLocked && signedIn ? <LockScreen /> : children;
}

function LockScreen() {
  const [state, setState] = useState<"asleep" | "waking" | "refused" | "failed">("asleep");
  useEffect(() => void finishSignIn().catch(() => {}), []); // Offline, it stays locked.

  async function wake() {
    setState("waking");
    await unlock().catch(() => setState("refused"));
  }
  async function useGoogle() {
    try {
      await startSignIn();
      await signIn();
    } catch (error) {
      unstable_rethrow(error); // Lets the redirect to Google through.
      setState("failed");
    }
  }

  return (
    <main>
      <Scene title="Monad" mood={state === "waking" ? "awake" : "asleep"} />
      <div className="row">
        <button onClick={wake} disabled={state === "waking"}>
          Wake Mo to unlock
        </button>
      </div>
      {(state === "refused" || state === "failed") && (
        <form action={useGoogle}>
          <p role="alert">{state === "failed" ? "Couldn’t reach Google. Try again once you’re connected." : "Still locked. Try again, or sign in again to turn the lock off."}</p>
          <button className="row">Sign in with Google</button>
        </form>
      )}
    </main>
  );
}

/** Its lines in the settings, for this device only. */
export function LockSetting() {
  const isOn = useIsOn();
  const [key, setKey] = useState<string>();
  useEffect(() => {
    const name = /iPhone/.test(navigator.userAgent) ? "Face ID" : /Mac/.test(navigator.userAgent) ? "Touch ID" : "a passkey";
    void canLock().then((can) => can && setKey(name));
  }, []);

  async function toggle() {
    if (isOn) return turnOff();
    try {
      await turnOn();
    } catch (error) {
      if ((error as Error).name !== "NotAllowedError") alert("Couldn’t set up the lock. Try again in a moment."); // Otherwise you cancelled.
    }
  }

  if (!key && !isOn) return null;
  return (
    <>
      <button className={styles.line} role="switch" aria-checked={isOn} onClick={toggle}>
        Lock with {key ?? "a passkey"} <small>{isOn ? "On" : "Off"}</small>
      </button>
      {isOn && <button onClick={lockNow}>Lock now</button>}
    </>
  );
}
