"use client";

import { Analytics } from "@vercel/analytics/next";

/** Tells Vercel which pages you open. What comes after the ? stays here: it holds your searches and what you tapped. */
export const Visits = () => <Analytics beforeSend={(event) => ({ ...event, url: event.url.split("?")[0] })} />;
