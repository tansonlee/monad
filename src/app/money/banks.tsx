"use client";

import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { isFresh, sync as reload } from "@/components/store";
import type { Bank } from "@/lib/changes";
import { finishLink, startLink, sync } from "./actions";
import styles from "./money.module.css";

type Plaid = {
  create(options: {
    token: string;
    onSuccess(publicToken: string, metadata: { institution: { institution_id: string } | null }): void;
    onExit(): void;
  }): { open(): void };
};

const hour = 60 * 60 * 1000;

/** Plaid's own window, where you sign in to the bank. Monad never sees the password. */
function loadPlaid() {
  const loaded = () => (window as unknown as { Plaid?: Plaid }).Plaid;
  return new Promise<Plaid>((resolve, reject) => {
    if (loaded()) return resolve(loaded()!);
    const script = document.createElement("script");
    script.src = "https://cdn.plaid.com/link/v2/stable/link-initialize.js";
    script.onload = () => resolve(loaded()!);
    script.onerror = reject;
    document.head.append(script);
  });
}

/** Updates the banks when you open or come back to Money, at most once an hour. */
function useCatchUp(banks: Bank[], update: () => void) {
  const tried = useRef(0);
  useEffect(() => {
    const old = (time: number) => Date.now() - time > hour;
    const stale = banks.some(({ connection }) => connection?.ready && old(Date.parse(connection.syncedAt ?? "1970")));
    // The phone's copy may be old even if the banks were read since.
    if (!stale || !isFresh("money") || !old(tried.current)) return;
    tried.current = Date.now();
    void Promise.resolve().then(update);
  }, [banks, update]);
}

/** Catches up quietly, for pages that don't list the banks. */
export function CatchUp({ banks }: { banks: Bank[] }) {
  const [busy, start] = useTransition();
  useCatchUp(banks, () =>
    start(async () => {
      await sync().then(() => reload("money"), () => {}); // Without a connection, it waits for another time.
    }),
  );
  return <span role="status">{busy && "Updating…"}</span>;
}

export function Banks({ banks, real }: { banks: Bank[]; real: boolean }) {
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");

  async function run(label: string, work: () => Promise<string | undefined | void>) {
    setBusy(label);
    setProblem("");
    try {
      setProblem((await work()) ?? "");
      await reload("money");
    } catch (error) {
      unstable_rethrow(error); // Lets the redirect to /login through.
      setProblem("Something went wrong. Reload the page before trying again.");
    } finally {
      setBusy("");
    }
  }

  useCatchUp(banks, () => void (busy || run("Updating…", sync)));

  const open = (bank: Bank) => {
    const warning = `This uses 1 of your 10 real Plaid connections, for good. Connect ${bank.name}?`;
    if (real && !bank.connection && !confirm(warning)) return;
    return run(`Opening ${bank.name}…`, async () => {
      const [plaid, { token, repairing }] = await Promise.all([loadPlaid(), startLink(bank.institutionId)]);
      return new Promise<string | undefined>((resolve, reject) => {
        plaid
          .create({
            token,
            onExit: () => resolve(undefined),
            onSuccess: (publicToken, { institution }) => {
              if (repairing) {
                // The existing connection is fixed. Swapping this code would use up a new one.
                sync().then(() => resolve(undefined), reject);
              } else if (institution?.institution_id !== bank.institutionId) {
                resolve(`You picked a different bank from ${bank.name}, so nothing was connected.`);
              } else {
                setBusy(`Connecting ${bank.name}…`);
                finishLink(bank.institutionId, publicToken).then(resolve, reject);
              }
            },
          })
          .open();
      });
    });
  };

  const connected = banks.filter((bank) => bank.connection);
  const missing = banks.filter((bank) => !bank.connection);
  const needsYou = banks.some(({ connection }) => connection && (connection.error || !connection.ready));

  return (
    <>
      <p className={styles.status} role="status">
        {busy || problem || (real ? "" : "Test mode: fake banks only")}
        {connected.length > 0 && (
          <button disabled={Boolean(busy)} onClick={() => run("Updating…", sync)}>
            Refresh
          </button>
        )}
      </p>
      <details className={styles.banks} open={needsYou || connected.length === 0}>
        <summary>Banks</summary>
        {connected.map((bank) => (
          <section key={bank.institutionId}>
            <h2>
              {bank.name}
              {bank.connection!.ready && (
                <button disabled={Boolean(busy)} onClick={() => open(bank)}>
                  {bank.connection!.error === "ITEM_LOGIN_REQUIRED" ? "Sign in again" : "Edit accounts"}
                </button>
              )}
            </h2>
            {!bank.connection!.ready && (
              <p className={styles.late}>Connecting was cut off, and may have used a connection. Don’t try again yet.</p>
            )}
            {bank.connection!.error && (
              <p className={styles.late}>
                {bank.connection!.error === "ITEM_LOGIN_REQUIRED"
                  ? `${bank.name} needs you to sign in again. This won’t use another connection.`
                  : `Couldn’t update (${bank.connection!.error}). Showing the last balances.`}
              </p>
            )}
          </section>
        ))}
        {missing.length > 0 && (
          <section>
            <h2>Not connected</h2>
            <div className={styles.missing}>
              {missing.map((bank) => (
                <button key={bank.institutionId} disabled={Boolean(busy)} onClick={() => open(bank)}>
                  Connect {bank.name}
                </button>
              ))}
            </div>
          </section>
        )}
      </details>
    </>
  );
}
