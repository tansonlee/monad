import { Suspense } from "react";
import { Scene } from "@/components/scene";
import { signIn } from "./actions";

export default function Login({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <Scene title="Monad" />
      <form action={signIn} className="row">
        <button>Sign in with Google</button>
      </form>
      <Suspense>
        <LoginError searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function LoginError({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  if (!error) return null;
  return (
    <p role="alert">
      {error === "not_allowed"
        ? "That Google account can’t use this app."
        : "Sign-in failed. Please try again."}
    </p>
  );
}
