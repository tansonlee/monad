/** Where the owner lives. Keep it in step with vercel.json. */
export const homeTimeZone = "America/Toronto";

/** The calendar day in a time zone, as YYYY-MM-DD. Leave it out for where you are now. */
export const dayOf = (date: Date, timeZone?: string) => date.toLocaleDateString("en-CA", { timeZone });
export const today = (timeZone?: string) => dayOf(new Date(), timeZone);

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

export const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);

export const shiftDay = (day: string, by: number) => new Date(Date.parse(day) + by * 86_400_000).toISOString().slice(0, 10);

/** "Today", "Yesterday", or "Friday, Dec 18". */
export function nameDay(day: string, today: string) {
  if (day === today) return "Today";
  if (day === shiftDay(today, -1)) return "Yesterday";
  return new Date(day).toLocaleDateString("en", {
    timeZone: "UTC",
    weekday: "long",
    month: "short",
    day: "numeric",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });
}
