import { checkRateLimit, rateLimitKeyFromIp } from "@/lib/rate-limit"

/**
 * Tries allowed in fifteen minutes, on the way in and on everything that sends
 * an email. Two counters each, because they stop different things: per
 * address, somebody working on one account or flooding one mailbox; per IP,
 * one machine walking a list of addresses, which the first never sees.
 *
 * The per-IP number is the generous one: an office shares an address.
 */
export const AUTH_LIMITS = {
  signin: { ip: 20, address: 5 },
  signup: { ip: 20, address: 3 },
  magic: { ip: 20, address: 3 },
  reset: { ip: 20, address: 3 },
  verify: { ip: 20, address: 3 },
} as const

export type AuthLimit = keyof typeof AUTH_LIMITS

/**
 * The same doors on the auth API. A request sent straight to /api/auth never
 * meets the server actions, so src/auth.ts applies the same counters there.
 */
export function authLimitForPath(path: string): AuthLimit | null {
  const paths: Record<string, AuthLimit> = {
    "/sign-in/email": "signin",
    "/sign-up/email": "signup",
    "/sign-in/magic-link": "magic",
    "/request-password-reset": "reset",
    "/send-verification-email": "verify",
  }
  return paths[path] ?? null
}

/** True while both the caller and the address are under their limit. */
export async function allowAuthAttempt(limit: AuthLimit, email: string): Promise<boolean> {
  const { ip, address } = AUTH_LIMITS[limit]
  // IP first: a caller already refused must not use up the address's tries, or
  // one machine could lock anybody out of the forms.
  if (!(await checkRateLimit(await rateLimitKeyFromIp(`${limit}-ip`), ip))) return false
  return checkRateLimit(`${limit}:${email.trim().toLowerCase()}`, address)
}
