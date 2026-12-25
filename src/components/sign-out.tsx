"use client";

import { sendDrafts } from "@/app/journal/draft";
import { signOut } from "@/app/login/actions";
import { forgetDevice } from "./reminders";
import { forget, sync, unsent, useStore } from "./store";

/** Also removes the copy of your data from this device. */
export function SignOut() {
  const { offline } = useStore();
  async function leave() {
    if (offline) return alert("You’re offline. Sign out once you’re connected.");
    await sync();
    const left = (await sendDrafts(true)) + unsent();
    if (left && !confirm("Some changes haven’t been sent, and signing out would lose them. Sign out anyway?")) return;
    await forgetDevice().catch(() => {}); // Signing out matters more than tidying up.
    await forget();
    await navigator.clearAppBadge?.().catch(() => {});
    await signOut();
  }
  return (
    <form action={leave}>
      <button>Sign out</button>
    </form>
  );
}
