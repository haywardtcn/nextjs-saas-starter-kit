import { cookies } from "next/headers"
import { isAppLocale } from "./paths"
import { defaultAppLocale, type AppLocale } from "./routing"

/**
 * The language of the pages whose address does not carry one: sign-in, the
 * dashboard and the admin panel.
 *
 * Two places hold it. The cookie is this browser's choice, set by the language
 * menu, or by the first visit to a translated public page. `User.locale` is the
 * account's, for what happens with no browser around (an email sent from a
 * Stripe webhook) and for the first visit from a new device.
 */
export const LOCALE_COOKIE = "NEXT_LOCALE"

/** Set without `httpOnly` on purpose: it is a display preference, not a secret. */
export const LOCALE_COOKIE_OPTIONS = { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" } as const

/** What this browser chose, or null. The cookie is visitor input, so it is checked. */
export async function chosenLocale(): Promise<AppLocale | null> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value
  return isAppLocale(value) ? value : null
}

/** The browser's choice, then the account's, then the default. */
export async function preferredLocale(): Promise<AppLocale> {
  const chosen = await chosenLocale()
  if (chosen) return chosen
  // Imported here because the auth module sends emails, which read messages,
  // which end up back in this file.
  const { getCurrentUser } = await import("@/lib/auth")
  const saved = (await getCurrentUser())?.locale
  return isAppLocale(saved) ? saved : defaultAppLocale
}
