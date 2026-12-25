import { headers } from "next/headers";

/** Where you are now. Vercel's servers run in UTC, so it comes from the request. */
export const visitorTimeZone = async () =>
  (await headers()).get("x-vercel-ip-timezone") ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
