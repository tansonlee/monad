"use server";

// Only what talks to the banks. Everything else goes through lib/sync.ts.

import { requireUser } from "@/lib/auth";
import * as money from "@/lib/money";

export async function startLink(institutionId: string) {
  await requireUser();
  return money.createLinkToken(institutionId);
}

/** Returns what went wrong, if anything. */
export async function finishLink(institutionId: string, publicToken: string) {
  await requireUser();
  const problem = await money.connectBank(institutionId, publicToken);
  if (!problem) await money.syncBanks();
  return problem;
}

export async function sync() {
  await requireUser();
  await money.syncBanks();
}
