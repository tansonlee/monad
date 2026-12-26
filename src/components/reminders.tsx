"use client";

import { unstable_rethrow, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { clockIn, nameTime } from "@/lib/dates";
import { Dialog, openOver, Title } from "./dialog";
import { removeDevice, saveDevice, turnOnReminders } from "./reminder-actions";
import styles from "./reminders.module.css";
import { change, useStore } from "./store";
import { TimeSky } from "./time-sky";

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

const problems: Partial<Record<State, string>> = {
  unsupported: "Add Monad to your Home Screen to get reminders.",
  blocked: "Reminders are blocked. Allow notifications in your device’s settings.",
  failed: "Couldn’t set up reminders. Try again in a moment.",
};

/** One line in the settings. It opens a panel to turn reminders on for this device, and pick when they come. */
export function Reminders({ publicKey }: { publicKey?: string }) {
  const [state, setState] = useState<State>("loading");
  const [isBusy, setIsBusy] = useState(false);
  const isOpen = useSearchParams().has("remind");

  useEffect(() => {
    async function check(): Promise<State> {
      if (!isSupported()) return "unsupported";
      const worker = await navigator.serviceWorker.ready;
      const subscription = await worker.pushManager.getSubscription();
      if (!subscription) return "off";
      await saveDevice(toSaved(subscription)).catch(() => {}); // In case the server lost track of it. Offline, it can wait.
      return "on";
    }
    check().then(setState, () => setState("failed"));
  }, []);

  // It follows you when you travel. Said once for each place, so two devices far apart don't argue.
  const reminder = useStore().data.settings?.reminder;
  const told = useRef<string>(undefined);
  useEffect(() => {
    const { timeZone } = clockIn();
    if (state !== "on" || !reminder || told.current === timeZone) return;
    told.current = timeZone;
    if (reminder.timeZone !== timeZone) change({ type: "remind", timeZone });
  }, [state, reminder]);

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
    setIsBusy(true);
    try {
      await (state === "on" ? forgetDevice() : turnOn());
      setState(state === "on" ? "off" : "on");
    } catch (error) {
      unstable_rethrow(error); // Lets the redirect to /login through.
      setState(Notification.permission === "denied" ? "blocked" : "failed");
    } finally {
      setIsBusy(false);
    }
  }

  if (!publicKey || state === "loading" || !reminder) return null;
  const isOn = state === "on";
  return (
    <>
      <button className={styles.line} aria-haspopup="dialog" onClick={() => openOver("remind", "1")}>
        Reminders <small>{isOn ? nameTime(reminder.time) : "Off"}</small>
      </button>
      {/* In the body, because a menu hides whatever is inside it when it closes. */}
      {isOpen &&
        createPortal(
          <Dialog>
            <Title>Reminders</Title>
            <TimeSky
              time={reminder.time}
              isOff={!isOn}
              note={isBusy ? "One moment…" : isOn ? undefined : (problems[state] ?? "Off on this device.")}
              onPick={(time) => change({ type: "remind", time, timeZone: clockIn().timeZone })}
            >
              <input
                type="checkbox"
                role="switch"
                aria-label="Reminders on this device"
                className={styles.switch}
                checked={isOn !== isBusy}
                disabled={isBusy || state === "unsupported"}
                onChange={toggle}
              />
            </TimeSky>
          </Dialog>,
          document.body,
        )}
    </>
  );
}
