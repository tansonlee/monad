import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

type Identity = { email?: string | null; emailVerified?: boolean };

function isAllowed({ email, emailVerified }: Identity) {
  const allowed = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  return Boolean(allowed) && emailVerified === true && email?.toLowerCase() === allowed;
}

// No database, so Better Auth keeps the whole session in an encrypted cookie.
export const auth = betterAuth({
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      prompt: "select_account",
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 90 }, // Fixed: cookie-only sessions don't extend with use.
  account: { storeAccountCookie: false }, // Google's tokens aren't needed after sign-in.
  user: {
    validateUserInfo: ({ user }) => (isAllowed(user) ? undefined : { error: "not_allowed" }),
  },
  onAPIError: { errorURL: "/login" },
  plugins: [nextCookies()],
});

export async function getUser(requestHeaders: Headers) {
  const session = await auth.api.getSession({ headers: requestHeaders });
  return session && isAllowed(session.user) ? session.user : null;
}

/** Call in every page and server action that touches personal data. */
export async function requireUser() {
  return (await getUser(await headers())) ?? redirect("/login");
}
