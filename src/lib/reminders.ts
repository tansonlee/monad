import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { clockIn, homeTimeZone } from "@/lib/dates";

const isTimeZone = (name: string) => {
  try {
    return Boolean(new Intl.DateTimeFormat("en", { timeZone: name }));
  } catch {
    return false;
  }
};
/** Times are on the half hour, because that's how often vercel.json checks. */
export const reminding = z.object({ time: z.string().regex(/^([01]\d|2[0-3]):[03]0$/).optional(), timeZone: z.string().refine(isTimeZone) });

/** `sent` is the last day that's been dealt with. */
type Reminder = { time: string; timeZone: string; sent?: string | null };

const key = "reminder";
export async function getReminder(): Promise<Reminder> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  return { time: "20:00", timeZone: homeTimeZone, ...(row?.value as Partial<Reminder>) };
}

async function save(value: Partial<Reminder>) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value: sql`${settings.value} || ${JSON.stringify(value)}::jsonb` } });
}

/** Changes the time, or only where you are. A time that has passed starts tomorrow. */
export async function setReminder({ time, timeZone }: z.infer<typeof reminding>) {
  const isNew = time && time !== (await getReminder()).time;
  const now = clockIn(timeZone);
  await save({ timeZone, ...(isNew && { time, sent: now.time >= time ? now.day : null }) });
}

/** The day to remind you about, if it's time and that hasn't happened yet. A late check still counts, until midnight. */
export async function dueReminder() {
  const { time, timeZone, sent } = await getReminder();
  const now = clockIn(timeZone);
  return now.time >= time && sent !== now.day ? now : undefined;
}
export const markReminded = (day: string) => save({ sent: day });
