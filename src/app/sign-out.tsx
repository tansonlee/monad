"use client";

import { signOut } from "./login/actions";
import { forgetDevice } from "./todos/reminders";

export function SignOut() {
  async function leave() {
    await forgetDevice().catch(() => {}); // Signing out matters more than tidying up.
    await signOut();
  }

  return (
    <form action={leave} className="row">
      <button>Sign out</button>
    </form>
  );
}
