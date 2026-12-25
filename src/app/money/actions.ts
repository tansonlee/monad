"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import * as money from "@/lib/money";
import type { Category } from "@/lib/sorting";
import * as db from "@/lib/transactions";

export async function startLink(institutionId: string) {
  await requireUser();
  return money.createLinkToken(institutionId);
}

/** Returns what went wrong, if anything. */
export async function finishLink(institutionId: string, publicToken: string) {
  await requireUser();
  const problem = await money.connectBank(institutionId, publicToken);
  if (!problem) await money.syncBanks();
  refresh();
  return problem;
}

export async function sync() {
  await requireUser();
  await money.syncBanks();
  refresh();
}

export async function sortItem(id: string, category: Category, always: boolean) {
  await requireUser();
  await db.sortItem(db.id.parse(id), db.category.parse(category), z.boolean().parse(always));
  refresh();
}

export async function findPurchases(id: string, search: string) {
  await requireUser();
  return db.findPurchases(db.id.parse(id), z.string().parse(search));
}

export async function payBack(id: string, purchaseId: string) {
  await requireUser();
  await db.payBack(db.id.parse(id), db.id.parse(purchaseId));
  refresh();
}

export async function resetItem(id: string, alsoRule: boolean) {
  await requireUser();
  await db.resetItem(db.id.parse(id), z.boolean().parse(alsoRule));
  refresh();
}

export async function renameItem(id: string, to: string, always: boolean) {
  await requireUser();
  await db.renameItem(db.id.parse(id), z.string().trim().max(100).parse(to), z.boolean().parse(always));
  refresh();
}

export async function acceptGuesses(ids: string[]) {
  await requireUser();
  await db.acceptGuesses(z.array(db.id).parse(ids));
  refresh();
}
