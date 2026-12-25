"use client";

import { useEffect } from "react";
import { Scene } from "@/components/scene";

export default function Failed({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <>
      <Scene title="Oh no" mood="asleep" />
      <p className="row">Something went wrong. Nothing you saved is lost.</p>
      <button onClick={retry}>Try again</button>
    </>
  );
}
