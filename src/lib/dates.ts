/** Where the owner lives. Keep it in step with vercel.json. */
export const homeTimeZone = "America/Toronto";

/** The calendar day in a time zone, as YYYY-MM-DD. */
export const dayOf = (date: Date, timeZone: string) => date.toLocaleDateString("en-CA", { timeZone });

/** "today", "tomorrow", "3 days ago", or "Mar 4" when it's a week or more away. */
export function friendlyDate(day: string, today: string) {
  const days = Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);
  if (Math.abs(days) < 7) return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(days, "day");
  return new Date(day).toLocaleDateString("en", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });
}
