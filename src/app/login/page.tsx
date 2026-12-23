import { Suspense } from "react";
import { signIn } from "./actions";

export default function Login({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1>Monad</h1>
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
