import { createHash, timingSafeEqual } from "node:crypto";

// Hashing gives timingSafeEqual the equal-length inputs it requires.
const hash = (value: string) => createHash("sha256").update(value).digest();

/** Whether a request carries `Authorization: Bearer <key>`. Always false if the key isn't set. */
export function hasBearer(request: Request, key: string | undefined) {
  return Boolean(key) && timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${key}`));
}
