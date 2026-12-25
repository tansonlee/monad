"use client";

import type { ComponentProps } from "react";

/** A dropdown that applies as soon as you pick. */
export function Filter(props: ComponentProps<"select">) {
  return <select {...props} onChange={(event) => event.target.form?.requestSubmit()} />;
}
