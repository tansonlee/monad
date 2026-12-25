"use client";

import { signOut } from "@/app/login/actions";
import { forgetDevice } from "./reminders";

export function SignOut() {
  async function leave() {
    await forgetDevice().catch(() => {}); // Signing out matters more than tidying up.
    await signOut();
  }
  return (
    <form action={leave}>
      <button>Sign out</button>
    </form>
  );
}
