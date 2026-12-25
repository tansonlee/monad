import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";

/** Runs a change, and says if it's still going or failed. */
export function useSave() {
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  const save = (work: () => Promise<void>) =>
    start(async () => {
      try {
        await work();
        setFailed(false);
      } catch (error) {
        unstable_rethrow(error); // Lets the redirect to /login through.
        setFailed(true);
      }
    });
  return { busy, failed, save };
}
