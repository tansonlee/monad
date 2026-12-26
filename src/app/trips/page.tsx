import { Suspense } from "react";
import { Scene } from "@/components/scene";
import { Trips } from "./trips";

export default function Page() {
  return (
    <Suspense fallback={<Scene title="Trips" />}>
      <Trips />
    </Suspense>
  );
}
