import { useSyncExternalStore } from "react";

/*
 * Hides the app on this device until its owner is there, using a passkey. It's a screen, not encryption: the copy of
 * your data stays as it was, and the server only knows about signing in.
 */

/** "on", or once you've gone to sign in with Google instead, when the sign-in before that was made. */
const name = "lock";
const away = 5 * 60 * 1000;

let open = false; // Only remembered here, so closing the app locks it.
let leftAt = Infinity;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
const random = () => crypto.getRandomValues(new Uint8Array(32)); // The server never checks it, so any will do.

const isOn = () => localStorage.getItem(name) !== null;
const isLocked = () => isOn() && !open;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export const useIsLocked = () => useSyncExternalStore(subscribe, isLocked, () => false);
export const useIsOn = () => useSyncExternalStore(subscribe, isOn, () => false);

/** Hides everything while you're away, so coming back never shows it for a moment first. */
export function watch() {
  const onChange = () => {
    const isAway = document.visibilityState === "hidden";
    if (isAway) leftAt = Date.now();
    else if (Date.now() - leftAt >= away) open = false;
    document.body.style.visibility = isAway && isOn() ? "hidden" : "";
    tell();
  };
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

export const canLock = async () => Boolean(await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable());

export async function turnOn() {
  await navigator.credentials.create({
    publicKey: {
      challenge: random(),
      rp: { name: "Monad" },
      // Always the same, so turning it on again replaces the passkey instead of adding another.
      user: { id: new TextEncoder().encode("monad"), name: "Monad", displayName: "Monad" },
      pubKeyCredParams: [-7, -257].map((alg) => ({ type: "public-key", alg })),
      authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: "required" },
    },
  });
  open = true;
  localStorage.setItem(name, "on");
  tell();
}

export function turnOff() {
  localStorage.removeItem(name);
  tell();
}

export function lockNow() {
  open = false;
  tell();
}

/** Any of Monad's passkeys will do, because one made on another of your devices may have replaced this one's. */
export async function unlock() {
  await navigator.credentials.get({ publicKey: { challenge: random(), userVerification: "required" } });
  open = true;
  localStorage.setItem(name, "on");
  tell();
}

async function signedInAt(): Promise<string | undefined> {
  const response = await fetch("/api/auth/get-session", { cache: "no-store" });
  if (!response.ok) throw new Error(`Checking the sign-in failed with ${response.status}`);
  return (await response.json())?.session.createdAt;
}

/** Call before signing in with Google to get past the lock. */
export const startSignIn = async () => localStorage.setItem(name, (await signedInAt()) ?? "none");

/** Turns the lock off if you've signed in again since. Going back without doing it leaves it locked. */
export async function finishSignIn() {
  const before = localStorage.getItem(name);
  if (!before || before === "on") return;
  const now = await signedInAt();
  if (now && now !== before) turnOff();
}
