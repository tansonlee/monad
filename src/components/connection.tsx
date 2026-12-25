"use client";

import { useStore } from "./store";
import styles from "./scene.module.css";

/** A cloud in the sky while there's no connection. */
export function Connection() {
  const { offline, waiting, failed } = useStore();
  if (failed) return <p role="alert" className={styles.cloud}>☁️ A change couldn’t be saved, so it was undone.</p>;
  if (!offline) return null;
  return (
    <p role="status" className={styles.cloud}>
      ☁️ Offline{waiting > 0 && ` · ${waiting} to send`}
    </p>
  );
}
