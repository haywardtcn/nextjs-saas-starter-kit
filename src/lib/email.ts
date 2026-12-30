import { siteConfig } from "@/config/site"
import { siteTagline } from "@/config/site-text"
import { emailAccent } from "@/config/brand"
import { getTranslations } from "next-intl/server"
import { isAppLocale, localizedPath } from "@/i18n/paths"
import { defaultAppLocale, type AppLocale } from "@/i18n/routing"
import { deliver } from "@/lib/email-delivery"
import { resendClient, sendEmail } from "@/lib/email-transport"
import { contactStateFrom, type NewsletterContactState } from "@/lib/newsletter-contact"

/**
 * The language an email is written in: the recipient's, as saved on their
 * account or sent with the form, or the default when there is none.
 *
 * Passed in by every caller and never read from the request. A Stripe webhook
 * comes from a server, not from the recipient's browser, so asking there would
 * silently give the default. The value may come from the database or a form, so
 * it is checked here.
 */
type Recipient = string | null | undefined

function emailLocale(locale: Recipient): AppLocale {
  return isAppLocale(locale) ? locale : defaultAppLocale
}

function emailStrings(locale: Recipient) {
  return getTranslations({ locale: emailLocale(locale), namespace: "email" })
}

function longDate(date: Date, locale: Recipient) {
  return new Intl.DateTimeFormat(emailLocale(locale), { dateStyle: "long" }).format(date)
}

function money(amount: number, currency: string, locale: Recipient) {
  return new Intl.NumberFormat(emailLocale(locale), {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount / 100)
}

export async function sendWelcomeEmail(to: string, locale: Recipient, name: string) {
  return sendEmail({
    kind: "welcome",
    to,
    subject: (await emailStrings(locale))("welcome", { site: siteConfig.name }),
    html: await welcomeTemplate(locale, name),
  })
}

export async function sendSubscriptionConfirmation(
  to: string,
  locale: Recipient,
  name: string,
  planName: string,
  amount: number,
  currency: string,
  renewalDate: Date,
  // Set when the subscription starts with a free trial. Nothing has been
  // charged yet, so the email says when the first charge happens instead of
  // announcing an active subscription.
  trialEndDate?: Date
) {
  return sendEmail({
    kind: "subscription-confirmation",
    to,
    subject: trialEndDate
      ? (await emailStrings(locale))("trialStarted", { plan: planName })
      : (await emailStrings(locale))("subscriptionActive", { plan: planName }),
    html: await subscriptionTemplate(locale, name, planName, amount, currency, renewalDate, trialEndDate),
  })
}

export async function sendPurchaseConfirmation(
  to: string,
  locale: Recipient,
  name: string,
  planName: string,
  amount: number,
  currency: string
) {
  return sendEmail({
    kind: "purchase-confirmation",
    to,
    subject: (await emailStrings(locale))("purchaseConfirmed", { plan: planName }),
    html: await purchaseTemplate(locale, name, planName, amount, currency),
  })
}

export async function sendMagicLinkEmail(to: string, locale: Recipient, url: string) {
  return sendEmail({
    kind: "magic-link",
    to,
    subject: (await emailStrings(locale))("magicLink", { site: siteConfig.name }),
    html: await magicLinkTemplate(locale, url),
  })
}

export async function sendVerificationEmail(to: string, locale: Recipient, url: string) {
  return sendEmail({
    kind: "verify-email",
    to,
    subject: (await emailStrings(locale))("verifyEmail", { site: siteConfig.name }),
    html: await verifyEmailTemplate(locale, url),
  })
}

export async function sendPasswordResetEmail(to: string, locale: Recipient, url: string) {
  return sendEmail({
    kind: "password-reset",
    to,
    subject: (await emailStrings(locale))("passwordReset", { site: siteConfig.name }),
    html: await passwordResetTemplate(locale, url),
  })
}

export async function sendChangeEmailConfirmation(to: string, locale: Recipient, newEmail: string, url: string) {
  return sendEmail({
    kind: "change-email",
    to,
    subject: (await emailStrings(locale))("changeEmail", { site: siteConfig.name }),
    html: await changeEmailTemplate(locale, newEmail, url),
  })
}

export async function sendSubscriptionCancelledEmail(to: string, locale: Recipient, name: string, endDate: Date) {
  return sendEmail({
    kind: "subscription-cancelled",
    to,
    subject: (await emailStrings(locale))("subscriptionCancelled", { site: siteConfig.name }),
    html: await cancellationTemplate(locale, name, longDate(endDate, locale)),
  })
}

async function baseTemplate(locale: Recipient, content: string) {
  const tagline = await siteTagline(emailLocale(locale))
  return `<!DOCTYPE html>
<html lang="${emailLocale(locale)}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  body { margin: 0; padding: 0; background: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
  .container { max-width: 560px; margin: 40px auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; }
  .header { background: ${emailAccent}; padding: 32px 40px; text-align: center; }
  .header h1 { color: #ffffff; margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.5px; }
  .header p { color: rgba(255,255,255,0.8); margin: 8px 0 0; font-size: 14px; }
  .body { padding: 40px; color: #1e293b; }
  .body p { margin: 0 0 16px; line-height: 1.6; font-size: 15px; color: #475569; }
  .highlight { background: #f1f5f9; border-radius: 8px; padding: 20px 24px; margin: 24px 0; }
  .highlight p { margin: 4px 0; font-size: 14px; }
  .highlight strong { color: #0f172a; }
  .btn { display: inline-block; background: ${emailAccent}; color: #ffffff !important; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 15px; margin: 8px 0; }
  .footer { padding: 24px 40px; border-top: 1px solid #f1f5f9; text-align: center; }
  .footer p { margin: 0; font-size: 12px; color: #94a3b8; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>⚡ ${siteConfig.name}</h1>
    <p>${tagline}</p>
  </div>
  <div class="body">
    ${content}
  </div>
  <div class="footer">
    <p>© ${new Date().getFullYear()} ${siteConfig.name} · <a href="${siteConfig.url}" style="color:#94a3b8">${siteConfig.url.replace(/^https?:\/\//, "")}</a></p>
  </div>
</div>
</body>
</html>`
}

async function welcomeTemplate(locale: Recipient, name: string) {
  const t = await emailStrings(locale)
  return baseTemplate(locale, `
    <p>${t("welcomeBody.hello", { name: escapeHtml(name) || t("welcomeBody.helloFallback") })}</p>
    <p>${t("welcomeBody.intro", { site: siteConfig.name })}</p>
    <p>${t("welcomeBody.whatNext")}</p>
    <div class="highlight">
      ${t.raw("welcomeBody.bullets")}
    </div>
    <p>${t("welcomeBody.ready")}</p>
    <a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard" class="btn">${t("welcomeBody.cta")}</a>
    <p style="margin-top:24px">${t("welcomeBody.help")}</p>
  `)
}

async function magicLinkTemplate(locale: Recipient, url: string) {
  const t = await emailStrings(locale)
  return baseTemplate(locale, `
    <p>${t("magicLinkBody.hello")}</p>
    <p>${t("magicLinkBody.intro", { site: siteConfig.name })}</p>
    <a href="${url}" class="btn">${t("magicLinkBody.cta", { site: siteConfig.name })}</a>
    <p style="margin-top:24px">${t("magicLinkBody.ignore")}</p>
  `)
}

/**
 * Not the sign-in email: this one can reach somebody who never signed up,
 * because a stranger typed their address. It says what clicking does.
 */
async function verifyEmailTemplate(locale: Recipient, url: string) {
  const t = await emailStrings(locale)
  return baseTemplate(locale, `
    <p>${t("verifyEmailBody.hello")}</p>
    <p>${t("verifyEmailBody.intro", { site: siteConfig.name })}</p>
    <a href="${url}" class="btn">${t("verifyEmailBody.cta")}</a>
    <p style="margin-top:24px">${t("verifyEmailBody.ignore")}</p>
  `)
}

async function passwordResetTemplate(locale: Recipient, url: string) {
  const t = await emailStrings(locale)
  return baseTemplate(locale, `
    <p>${t("passwordResetBody.hello")}</p>
    <p>${t("passwordResetBody.intro", { site: siteConfig.name })}</p>
    <a href="${url}" class="btn">${t("passwordResetBody.cta")}</a>
    <p style="margin-top:24px">${t("passwordResetBody.ignore")}</p>
  `)
}

/**
 * The confirmation that goes to the address the account has NOW, not the one it
 * is moving to. That is the point of it: if somebody with your session tries to
 * walk off with the account, the warning arrives where they cannot read it.
 */
async function changeEmailTemplate(locale: Recipient, newEmail: string, url: string) {
  const t = await emailStrings(locale)
  return baseTemplate(locale, `
    <p>${t("changeEmailBody.hello")}</p>
    <p>${t("changeEmailBody.intro", { site: siteConfig.name, newEmail })}</p>
    <a href="${url}" class="btn">${t("changeEmailBody.cta")}</a>
    <p style="margin-top:24px">${t("changeEmailBody.next")}</p>
    <p>${t("changeEmailBody.ignore")}</p>
  `)
}

async function subscriptionTemplate(
  locale: Recipient,
  name: string,
  planName: string,
  amount: number,
  currency: string,
  renewalDate: Date,
  trialEndDate?: Date
) {
  const t = await emailStrings(locale)
  const formatted = money(amount, currency, locale)
  const intro = trialEndDate
    ? t.raw("subscriptionBody.introTrial").replace("{plan}", planName).replace("{date}", longDate(trialEndDate, locale))
    : t.raw("subscriptionBody.intro").replace("{plan}", planName)
  const dateLine = trialEndDate
    ? `<p><strong>${t("subscriptionBody.labelTrialEnd")}</strong> ${longDate(trialEndDate, locale)}</p>`
    : `<p><strong>${t("subscriptionBody.labelRenewal")}</strong> ${longDate(renewalDate, locale)}</p>`

  return baseTemplate(locale, `
    <p>${t("subscriptionBody.hello", { name: escapeHtml(name) || t("welcomeBody.helloFallback") })}</p>
    <p>${intro}</p>
    <div class="highlight">
      <p><strong>${t("subscriptionBody.labelPlan")}</strong> ${planName}</p>
      <p><strong>${t("subscriptionBody.labelAmount")}</strong> ${formatted}</p>
      ${dateLine}
    </div>
    <p>${t("subscriptionBody.access", { site: siteConfig.name })}</p>
    <a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard/billing" class="btn">${t("subscriptionBody.cta")}</a>
    <p style="margin-top:24px">${t("subscriptionBody.changes")}</p>
  `)
}

async function purchaseTemplate(locale: Recipient, name: string, planName: string, amount: number, currency: string) {
  const t = await emailStrings(locale)
  const formatted = money(amount, currency, locale)

  return baseTemplate(locale, `
    <p>${t("purchaseBody.hello", { name: escapeHtml(name) || t("welcomeBody.helloFallback") })}</p>
    <p>${t.raw("purchaseBody.intro").replace("{plan}", planName)}</p>
    <div class="highlight">
      <p><strong>${t("purchaseBody.labelPlan")}</strong> ${planName}</p>
      <p><strong>${t("purchaseBody.labelAmount")}</strong> ${formatted} ${t("purchaseBody.oneTime")}</p>
    </div>
    <p>${t("purchaseBody.access", { site: siteConfig.name })}</p>
    <a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard/billing" class="btn">${t("purchaseBody.cta")}</a>
    <p style="margin-top:24px">${t("purchaseBody.receipt")}</p>
  `)
}

async function cancellationTemplate(locale: Recipient, name: string, endDate: string) {
  const t = await emailStrings(locale)
  return baseTemplate(locale, `
    <p>${t("cancellationBody.hello", { name: escapeHtml(name) || t("welcomeBody.helloFallback") })}</p>
    <p>${t.raw("cancellationBody.intro").replace("{site}", siteConfig.name).replace("{date}", endDate)}</p>
    <div class="highlight">
      <p>📅 <strong>${t("cancellationBody.labelEnds")}</strong> ${endDate}</p>
      <p>${t("cancellationBody.dataSafe")}</p>
    </div>
    <p>${t("cancellationBody.changedMind")}</p>
    <a href="${process.env.NEXT_PUBLIC_APP_URL}${localizedPath("/pricing", emailLocale(locale))}" class="btn">${t("cancellationBody.cta")}</a>
    <p style="margin-top:24px">${t("cancellationBody.feedback")}</p>
  `)
}

// ─── Contact form ───────────────────────────────────────────────────────────

/**
 * Delivers a contact-form message to the site owner, in the default language
 * whatever the visitor was reading in. replyTo points at the
 * visitor, so answering is a normal reply. All user input is HTML-escaped:
 * the message lands in an HTML email and must never carry markup through.
 */
export async function sendContactMessage(fromEmail: string, name: string | undefined, message: string) {
  return sendEmail({
    kind: "contact-message",
    to: siteConfig.contactEmail,
    replyTo: fromEmail,
    subject: (await emailStrings(null))("contact", { from: name || fromEmail }),
    html: await contactTemplate(escapeHtml(fromEmail), name ? escapeHtml(name) : undefined, escapeHtml(message)),
  })
}

/**
 * To whoever runs the site, never to a customer (src/lib/alert.ts). Values are
 * escaped: some of them, like an error message, can carry outside input.
 */
export async function sendOwnerAlert(to: string, summary: string, details: Record<string, string | null | undefined>) {
  const t = await emailStrings(null)
  const rows = Object.entries(details)
    .filter(([, value]) => value)
    .map(([name, value]) => `<p><strong>${escapeHtml(name)}:</strong> ${escapeHtml(String(value))}</p>`)
    .join("")
  return sendEmail({
    kind: "owner-alert",
    to,
    subject: t("ownerAlert", { site: siteConfig.name, summary }),
    html: await baseTemplate(null, `
    <p><strong>${escapeHtml(summary)}</strong></p>
    <div class="highlight">${rows}</div>
    <p>${t("ownerAlertBody", { site: siteConfig.name })}</p>
  `),
  })
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

async function contactTemplate(email: string, name: string | undefined, message: string) {
  const t = await emailStrings(null)
  return baseTemplate(null, `
    <p>${t("contactBody.intro")}</p>
    <div class="highlight">
      <p><strong>${t("contactBody.from")}</strong> ${name ? `${name} · ` : ""}${email}</p>
    </div>
    <p style="white-space:pre-wrap">${message}</p>
    <p style="margin-top:24px">${t("contactBody.reply")}</p>
  `)
}

// ─── Newsletter / waitlist (double opt-in) ──────────────────────────────────

export async function sendNewsletterConfirmEmail(to: string, locale: Recipient, confirmUrl: string) {
  return sendEmail({
    kind: "newsletter-confirm",
    to,
    subject: (await emailStrings(locale))("newsletterConfirm", { site: siteConfig.name }),
    html: await newsletterConfirmTemplate(locale, confirmUrl),
  })
}

export async function sendNewsletterWelcomeEmail(to: string, locale: Recipient, unsubscribeUrl: string) {
  return sendEmail({
    kind: "newsletter-welcome",
    to,
    subject: (await emailStrings(locale))("newsletterWelcome"),
    html: await newsletterWelcomeTemplate(locale, unsubscribeUrl),
  })
}

/**
 * Mirrors a confirmed subscriber onto the Resend Audience so issues can be
 * sent as Broadcasts from the Resend dashboard. No-op when
 * RESEND_AUDIENCE_ID is unset: the database list still works on its own.
 *
 * An address that is already on the audience gets an update instead: that is
 * the one who unsubscribed through a Broadcast and has just confirmed again,
 * and Resend keeps them out of every send until `unsubscribed` is cleared.
 */
export async function syncNewsletterContact(email: string) {
  const audienceId = process.env.RESEND_AUDIENCE_ID
  if (!audienceId) return
  const resend = await resendClient()
  const { error } = await resend.contacts.update({ email, audienceId, unsubscribed: false })
  if (!error) return
  await deliver("audience-add", () => resend.contacts.create({ email, audienceId, unsubscribed: false }))
}

/**
 * Where this address stands on the Resend audience. Two ways out never touch
 * the database: the unsubscribe link at the foot of a Broadcast, which is
 * Resend's, and a contact removed by hand from the Resend dashboard or its API.
 * Without asking, a person who left either way and signs up again looks
 * confirmed and active, and gets nothing.
 *
 * - `unsubscribed`: on the audience, and unsubscribed there;
 * - `missing`: Resend answers that the contact is not on the audience;
 * - `subscribed`: on the audience and receiving;
 * - `unknown`: no audience configured, or Resend gave another error. The
 *   caller does nothing then: with Resend down, a confirmation must not go to
 *   someone who is already in.
 */
export async function newsletterContactState(email: string): Promise<NewsletterContactState> {
  const audienceId = process.env.RESEND_AUDIENCE_ID
  if (!audienceId) return "unknown"
  const resend = await resendClient()
  return contactStateFrom(await resend.contacts.get({ email, audienceId }))
}

export async function removeNewsletterContact(email: string) {
  const audienceId = process.env.RESEND_AUDIENCE_ID
  if (!audienceId) return
  const resend = await resendClient()
  await deliver(
    "audience-remove",
    () => resend.contacts.remove({ email, audienceId }),
    // The one refusal that needs a person: this contact unsubscribed, and a
    // broadcast sent from Resend would still reach them.
    "this person unsubscribed: remove the contact from the Resend audience by hand before the next broadcast",
  )
}

async function newsletterConfirmTemplate(locale: Recipient, confirmUrl: string) {
  const t = await emailStrings(locale)
  return baseTemplate(locale, `
    <p>${t("newsletterConfirmBody.intro", { site: siteConfig.name })}</p>
    <a href="${confirmUrl}" class="btn">${t("newsletterConfirmBody.cta")}</a>
    <p style="margin-top:24px">${t("newsletterConfirmBody.expiry")}</p>
  `)
}

async function newsletterWelcomeTemplate(locale: Recipient, unsubscribeUrl: string) {
  // The kit's own waitlist sells the Pro tier; your clone's list promises
  // only what a generic waitlist can: news when there is some.
  //
  // Neither branch promises a cadence, and that is deliberate. A frequency
  // written here is the one the subscriber keeps in their inbox and can hold
  // you to, so only promise what you will still be doing in three months.
  const t = await emailStrings(locale)
  return baseTemplate(locale, `
    <p>${t("newsletterWelcomeBody.intro")}</p>
    <div class="highlight">
      ${t.raw("newsletterWelcomeBody.bullets")}
    </div>
    <p>${t("newsletterWelcomeBody.noSpam")}</p>
    <p style="margin-top:24px"><a href="${unsubscribeUrl}" style="color:#94a3b8">${t("newsletterWelcomeBody.unsubscribe")}</a></p>
  `)
}
