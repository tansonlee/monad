/** Where the owner lives. */
export const homeTimeZone = "America/Toronto";

/** The calendar day in a time zone, as YYYY-MM-DD. Leave it out for where you are now. */
export const dayOf = (date: Date, timeZone?: string) => date.toLocaleDateString("en-CA", { timeZone });
export const today = (timeZone?: string) => dayOf(new Date(), timeZone);

/** The day and time (HH:MM) in a time zone, or where you are now. */
export function clockIn(timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const now = new Date();
  return { timeZone, day: dayOf(now, timeZone), time: now.toLocaleTimeString("en-GB", { timeZone }).slice(0, 5) };
}
/** "8:00 PM" for 20:00. */
export const nameTime = (time: string) =>
  new Date(`2000-01-01T${time}Z`).toLocaleTimeString("en", { timeZone: "UTC", hour: "numeric", minute: "2-digit" });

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

/** How much of a trip's dates you remember. All of a month or a year means just that. */
export function precisionOf(start: string, end: string): "days" | "month" | "year" {
  if (start.endsWith("-01-01") && end === `${start.slice(0, 4)}-12-31`) return "year";
  return start.endsWith("-01") && end === lastDayOf(start.slice(0, 7)) ? "month" : "days";
}

/** The last day of a month (YYYY-MM). */
export const lastDayOf = (month: string) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).toISOString().slice(0, 10);

/** "May 2 – 8, 2026", "December 2023" or "2016". */
export function nameSpan(start: string, end: string) {
  const kind = precisionOf(start, end);
  const month = kind === "days" ? "short" : kind === "month" ? "long" : undefined;
  const format = new Intl.DateTimeFormat("en", { timeZone: "UTC", year: "numeric", month, day: kind === "days" ? "numeric" : undefined });
  return format.formatRange(new Date(start), new Date(kind === "days" ? end : start));
}
