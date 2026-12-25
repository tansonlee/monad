import { Suspense } from "react";
import { Scene } from "@/components/scene";
import { Journal } from "./journal";

export default function Page() {
  return (
    <Suspense fallback={<Scene title="Journal" />}>
      <Journal />
    </Suspense>
  );
}
