import { emailEnabled } from "@/lib/email-transport"
import { checkRateLimit } from "@/lib/rate-limit"

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Where alerts go: ALERT_EMAIL, or the contact address when one is set.
 * Never the placeholder in src/config/site.ts, which is somebody else's domain.
 */
export function alertRecipient(source: Record<string, string | undefined> = process.env): string | null {
  return source.ALERT_EMAIL || source.NEXT_PUBLIC_CONTACT_EMAIL || null
}

/**
 * Tells whoever runs the site that something needs a person: money taken and
 * nothing granted, a dispute with a deadline.
 *
 * Always written to the log, and emailed when email is configured. `key` names
 * the problem, so the same one is emailed once a day at most: Stripe retries a
 * failed event for days. It never throws, because an alert that breaks the
 * request it reports on makes things worse.
 */
export async function alertOwner(key: string, summary: string, details: Record<string, string | null | undefined> = {}) {
  console.error(`[alert] ${summary}`, details)

  const to = alertRecipient()
  if (!to || !emailEnabled()) return
  try {
    if (!(await checkRateLimit(`alert:${key}`, 1, DAY_MS))) return
    const { sendOwnerAlert } = await import("@/lib/email")
    await sendOwnerAlert(to, summary, details)
  } catch (error) {
    console.error("[alert] the email could not be sent:", error)
  }
}
