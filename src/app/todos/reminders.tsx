"use client";

import { unstable_rethrow } from "next/navigation";
import { useEffect, useState } from "react";
import { removeDevice, saveDevice, turnOnReminders } from "./actions";
import styles from "./todos.module.css";

type State = "loading" | "unsupported" | "off" | "on" | "blocked" | "failed";

const isSupported = () => "serviceWorker" in navigator && "PushManager" in window;
const toSaved = (subscription: PushSubscription) => subscription.toJSON() as Parameters<typeof saveDevice>[0];

/** Stops reminders on this device, here and on the server. */
export async function forgetDevice() {
  if (!isSupported()) return;
  const worker = await navigator.serviceWorker.getRegistration();
  const subscription = await worker?.pushManager.getSubscription();
  if (!subscription) return;
  await subscription.unsubscribe();
  await removeDevice(subscription.endpoint);
}

/** Turns push notifications on or off for this device: todos that are due, and money to sort. */
export function Reminders({ publicKey }: { publicKey?: string }) {
  const [state, setState] = useState<State>("loading");

  useEffect(() => {
    async function check(): Promise<State> {
      if (!isSupported()) return "unsupported";
      const worker = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
      const subscription = await worker.pushManager.getSubscription();
      if (!subscription) return "off";
      await saveDevice(toSaved(subscription)); // In case the server lost track of it.
      return "on";
    }
    check().then(setState, () => setState("failed"));
  }, []);

  async function turnOn() {
    const { pushManager } = await navigator.serviceWorker.ready;
    const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
    try {
      await turnOnReminders(toSaved(subscription));
    } catch (error) {
      await forgetDevice(); // Otherwise it would look on without working.
      throw error;
    }
  }

  async function toggle() {
    setState("loading");
    try {
      await (state === "on" ? forgetDevice() : turnOn());
      setState(state === "on" ? "off" : "on");
    } catch (error) {
      unstable_rethrow(error); // Lets the redirect to /login through.
      setState(Notification.permission === "denied" ? "blocked" : "failed");
    }
  }

  if (!publicKey || state === "loading") return null;
  return (
    <footer className={styles.reminders}>
      {state === "unsupported" && "For evening reminders on iPhone, add this app to your Home Screen."}
      {state === "blocked" && "Notifications are blocked. Allow them for Monad in your device’s settings."}
      {state === "failed" && "Couldn’t set up reminders. "}
      {(state === "off" || state === "on" || state === "failed") && (
        <button onClick={toggle}>
          {state === "on" ? "Evening reminders on · Turn off" : "Remind me in the evening"}
        </button>
      )}
    </footer>
  );
}
