import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Fake banks unless this is set, because real connections can't be replaced once used.
export const realBanks = process.env.PLAID_ENV === "production";
const environment = realBanks ? "production" : "sandbox";
const secret = realBanks ? process.env.PLAID_PRODUCTION_SECRET : process.env.PLAID_SANDBOX_SECRET;

/** Plaid answered and said no, so nothing happened. Any other error leaves the outcome unknown. */
export class PlaidError extends Error {
  constructor(public code: string) {
    super(`Plaid: ${code}`);
  }
}

export async function plaid<T>(path: string, body: { access_token?: string; [field: string]: unknown }): Promise<T> {
  if (body.access_token && !body.access_token.startsWith(`access-${environment}-`)) {
    throw new Error("Fake and real banks can’t be mixed");
  }
  const response = await fetch(`https://${environment}.plaid.com${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: process.env.PLAID_CLIENT_ID, secret, ...body }),
    signal: AbortSignal.timeout(30_000),
  });
  const result = await response.json();
  if (response.ok) return result;
  if (response.status < 500 && result.error_code) throw new PlaidError(result.error_code);
  throw new Error(`Plaid failed with ${response.status}`);
}

function key() {
  const bytes = Buffer.from(process.env.PLAID_TOKEN_KEY ?? "", "base64");
  if (bytes.length !== 32) throw new Error("PLAID_TOKEN_KEY must be 32 bytes in base64");
  return bytes;
}

export function encrypt(text: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

export function decrypt(text: string) {
  const bytes = Buffer.from(text, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12), { authTagLength: 16 });
  decipher.setAuthTag(bytes.subarray(12, 28));
  return decipher.update(bytes.subarray(28), undefined, "utf8") + decipher.final("utf8");
}
