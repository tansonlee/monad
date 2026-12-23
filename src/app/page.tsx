import { signOut } from "./login/actions";

export default function Home() {
  return (
    <>
      <h1>Home</h1>
      <form action={signOut} className="row">
        <button>Sign out</button>
      </form>
    </>
  );
}
