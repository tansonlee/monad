import { Suspense } from "react";
import { Shell } from "./shell";
import { Spending } from "./spending";

export default function Page() {
  return (
    <Suspense fallback={<Shell at="/money" />}>
      <Spending />
    </Suspense>
  );
}
