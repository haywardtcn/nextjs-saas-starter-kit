import { betterAuth } from "better-auth"
import { prismaAdapter } from "@better-auth/prisma-adapter"
import { createAuthEndpoint, createAuthMiddleware, APIError } from "better-auth/api"
import { setSessionCookie } from "better-auth/cookies"
import { magicLink, twoFactor } from "better-auth/plugins"
import { z } from "zod"
import { nextCookies } from "better-auth/next-js"
import type { BetterAuthPlugin } from "better-auth"
import { prisma } from "@/lib/prisma"
import { hashPassword, verifyPassword } from "@/lib/password"
import { generateBackupCodes } from "@/lib/backup-codes"
import { refusesAutomaticLink } from "@/lib/account-linking"
import { refusesEmailOnlySession } from "@/lib/email-only-sign-in"
import { allowAuthAttempt, authLimitForPath } from "@/lib/auth-limits"
import { authRateLimitStorage } from "@/lib/rate-limit"
import { dropUnprovenAccess } from "@/lib/unproven-access"
import { cleanDisplayName } from "@/lib/display-name"
import { siteConfig } from "@/config/site"
import { emailEnabled } from "@/lib/email-transport"
import { enabledOAuthProviders, oauthCredentials } from "@/lib/oauth-providers"
import { chosenLocale } from "@/i18n/preference"

// ─────────────────────────────────────────────────────────────────────────────
// Dev sign-in.
//
// It opens a session WITHOUT verifying any credential, so it is a small plugin
// with an endpoint of its own that creates the session itself.
//
// IT DOES NOT ASK FOR A SECOND FACTOR, and that is a decision rather than an
// oversight: a 2FA check bolted on here would be guarding a door that has no
// lock. What keeps it safe is that it is refused outside development.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Dev-only one-click sign-in. Never active in production: the check is on the
 * environment, not on the plugin being registered, so an accidental import
 * cannot enable it.
 */
const devLogin = () =>
  ({
    id: "dev-login",
    endpoints: {
      devSignIn: createAuthEndpoint(
        "/dev-login/sign-in",
        { method: "POST", body: z.object({ password: z.string() }) },
        async (ctx) => {
          if (process.env.NODE_ENV !== "development") {
            throw new APIError("NOT_FOUND")
          }
          if (ctx.body.password !== "dev") throw new APIError("UNAUTHORIZED")

          const user = await prisma.user.upsert({
            where: { email: "admin@dev.local" },
            update: {},
            create: {
              email: "admin@dev.local",
              name: "Dev Admin",
              emailVerified: true,
              role: "ADMIN",
            },
          })

          const session = await ctx.context.internalAdapter.createSession(user.id)
          await setSessionCookie(ctx, { session, user })
          return ctx.json({ ok: true })
        }
      ),
    },
  }) satisfies BetterAuthPlugin

/**
 * The language to write to somebody in: the account's, or the one of the browser
 * asking. The account comes first, because the two can be different people: a
 * reset or a sign-in link is requested for any address by anybody.
 */
async function languageOf(user: object | null): Promise<string | null> {
  const saved = user && "locale" in user ? user.locale : null
  return typeof saved === "string" ? saved : chosenLocale()
}

async function welcome(user: { email: string; name?: string | null }) {
  if (!emailEnabled()) return
  const { sendWelcomeEmail } = await import("@/lib/email")
  // Awaited for the same reason as the webhook emails: nothing guarantees a
  // promise left running after the response finishes.
  await sendWelcomeEmail(user.email, await languageOf(user), user.name ?? "").catch(console.error)
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),

  // Keeping the Auth.js variable name is deliberate: the upgrade to 2.0 already
  // drops every active session, and asking everyone to rename an environment
  // variable on top of that buys nothing.
  secret: process.env.AUTH_SECRET,

  // Without this the origin is taken from the incoming request, which makes
  // OAuth callbacks and redirects depend on whatever host answered. The kit
  // already ships this variable, so no new one appears in .env.example.
  baseURL: process.env.NEXT_PUBLIC_APP_URL,

  // The library's limits per IP and path stay as they are, in production only.
  // What changes is where they count: with Upstash configured, once for all
  // instances.
  rateLimit: { customStorage: authRateLimitStorage },

  hooks: {
    // The per-address limits, for requests that never meet the server actions.
    // The actions call the library without a request, and have counted already.
    before: createAuthMiddleware(async (ctx) => {
      const limit = authLimitForPath(ctx.path)
      if (!limit || !ctx.request) return
      if (!(await allowAuthAttempt(limit, String(ctx.body?.email ?? "")))) {
        throw new APIError("TOO_MANY_REQUESTS", { message: "Too many attempts. Try again in a few minutes." })
      }
    }),
  },

  user: {
    /**
     * Changing the address the account is identified by.
     *
     * Better Auth walks this in two hops, and both are worth knowing because
     * together they cover the two ways it goes wrong:
     *
     *   1. a confirmation to the address the account has NOW. Somebody who
     *      stole a session cannot move the account without also reading the old
     *      mailbox, and the rightful owner is warned where the thief cannot
     *      intercept it;
     *   2. only after that, a verification to the NEW address. A typo cannot
     *      strand the account somewhere nobody reads, because the move lands
     *      only when that second one is clicked.
     *
     * The email changes at the end of the chain, never before. Both hops need
     * `emailVerification.sendVerificationEmail`, configured further down.
     *
     * One behaviour worth knowing next to the UI: when the new address already
     * belongs to another account, the library answers exactly as it does on
     * success and sends nothing. That is deliberate — otherwise the form
     * becomes a way to ask which addresses are registered — and it is why the
     * page promises no email, only that we have taken the request.
     */
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: async ({ user, newEmail, url }) => {
        const { sendChangeEmailConfirmation } = await import("@/lib/email")
        await sendChangeEmailConfirmation(user.email, await languageOf(user), newEmail, url)
      },
    },

    /**
     * The door that automatic account linking would otherwise leave open.
     *
     * Better Auth asks for the second factor on `/sign-in/email` and nowhere
     * else. Linking is automatic for a provider that verified the address. Put
     * together, somebody who controls a Google account with your address can
     * press "Continue with Google", be attached to your existing account, and be
     * signed in WITHOUT the authenticator — even if you never connected Google
     * and sign in only with a password.
     *
     * The comparison that shows it is a hole rather than a trade-off: an attacker
     * holding your mailbox who tries a password reset is still stopped, because
     * signing in afterwards goes through `/sign-in/email` and asks for the code.
     * The social door does not ask.
     *
     * So the automatic half is refused for accounts that turned 2FA on, and only
     * the automatic half:
     *
     *   - connecting Google yourself from Settings still works. That request
     *     carries your session, which is what the cookie check below looks for,
     *     and you are already past the second factor when you make it;
     *   - signing in with a provider you connected on purpose still works,
     *     because the account is linked already and this never runs (T1: we do
     *     not ask for a TOTP on top of Google, which does that better);
     *   - a brand new account created through Google is untouched: it has no
     *     second factor to go around.
     */
    validateUserInfo: async ({ user, source }, ctx) => {
      // The rule itself is in src/lib/account-linking.ts; this gathers the two
      // facts it needs and does as it is told.
      if (source.method !== "oauth" || source.action !== "link-account") return
      if (!user.email) return

      const existing = await prisma.user.findUnique({
        where: { email: user.email },
        select: { id: true, twoFactorEnabled: true },
      })
      if (!existing) return

      // A session belonging to this same user means the request came from
      // inside the app — the "Connect" button in Settings — rather than from
      // the sign-in page. Whoever presses "Continue with Google" on the way in
      // has no such cookie, and that is the whole distinction.
      let hasOwnSession = false
      const token = await ctx.getSignedCookie(
        ctx.context.authCookies.sessionToken.name,
        ctx.context.secret
      )
      if (token) {
        const active = await ctx.context.internalAdapter.findSession(token)
        hasOwnSession = active?.session?.userId === existing.id
      }

      const refuse = refusesAutomaticLink({
        method: source.method,
        action: source.action,
        twoFactorEnabled: existing.twoFactorEnabled,
        hasOwnSession,
      })
      if (!refuse) return

      return {
        error: "two_factor_linking",
        errorDescription:
          "This account uses two-factor authentication. Sign in with your password and a code, then connect this provider from Settings.",
      }
    },

    additionalFields: {
      // Server-owned: `input: false` means neither the API nor an OAuth profile
      // can set it, so no one signs up as an admin. The values stay uppercase to
      // match the Prisma enum, which is what the admin panel and its tests read.
      role: {
        type: ["USER", "ADMIN"],
        required: false,
        defaultValue: "USER",
        input: false,
      },
      // The language of the emails and, on a new device, of the dashboard. Set
      // at sign-up below and by the language menu (src/app/actions/language.ts).
      locale: { type: "string", required: false, input: false },
    },
  },

  session: {
    // Sessions live in the database now, so `auth.api.getSession` would hit it
    // on nearly every request. This cache is the same trade the 1.6.4 fix made
    // by hand with a 60 second throttle: a session revoked elsewhere can stay
    // alive on another device until the cookie expires. Same window, same
    // reasoning, one config line instead of three files.
    cookieCache: { enabled: true, maxAge: 60 },
  },

  emailAndPassword: {
    enabled: true,
    // No session until the address is verified. Only when email is configured:
    // without it no link could ever arrive and nobody could sign in.
    requireEmailVerification: emailEnabled(),
    minPasswordLength: 8,
    // bcrypt only considers the first 72 bytes; reject longer input instead of
    // silently truncating it.
    maxPasswordLength: 72,
    // Replaces the sessionVersion column: resetting a password ends every other
    // session, which is what that column existed to fake.
    revokeSessionsOnPasswordReset: true,
    // Better Auth hashes with scrypt by default. We keep bcrypt so the hashes
    // already in the database still verify: without this, upgrading would lock
    // out every existing password user, and no data migration could fix it.
    password: {
      hash: hashPassword,
      verify: ({ password, hash }) => verifyPassword(password, hash),
    },
    sendResetPassword: async ({ user, url }) => {
      const { sendPasswordResetEmail } = await import("@/lib/email")
      await sendPasswordResetEmail(user.email, await languageOf(user), url)
    },
  },

  // Only the providers with both keys set (src/lib/oauth-providers.ts): one
  // registered without them fails on the first click, not at startup.
  socialProviders: Object.fromEntries(
    enabledOAuthProviders().map((provider) => [provider, oauthCredentials(provider)!])
  ),

  account: {
    // What Auth.js needed `allowDangerousEmailAccountLinking` for. Here it is
    // the default: a provider that verified the email links to the account that
    // already has it. Written out because it is a security-relevant behaviour,
    // and a reader should not have to know a default to know what happens.
    //
    // With two-factor authentication on the account, that convenience becomes a
    // way around it. See `validateUserInfo` below.
    accountLinking: { enabled: true },
    // The access and refresh tokens Google and GitHub hand out, encrypted with
    // AUTH_SECRET: a leaked backup must not open anybody's account over there.
    // Rows written before this stay readable, and are encrypted at the next
    // sign-in with that provider.
    encryptOAuthTokens: true,
  },


  emailVerification: {
    // Only when email is configured: with no key there is nothing to send and
    // sign-up still completes.
    sendOnSignUp: emailEnabled(),
    // The right password on an unverified account gets a fresh link instead of
    // a dead end: the first one lasts an hour.
    sendOnSignIn: emailEnabled(),
    autoSignInAfterVerification: true,
    // Also the second hop of a change of address (`user.changeEmail`).
    sendVerificationEmail: async ({ user, url }) => {
      const { sendVerificationEmail } = await import("@/lib/email")
      await sendVerificationEmail(user.email, await languageOf(user), url)
    },
    // Runs on the first verification only, never on a change of address.
    beforeEmailVerification: async (user, request) => {
      await dropUnprovenAccess(user.id, request)
      await welcome(user)
    },
  },

  // Where a failed OAuth round trip lands. The default is Better Auth's own
  // error page at /api/auth/error, which is outside the kit's design and says
  // nothing a visitor can act on. Sending it to the sign-in page means the
  // error code arrives as ?error=..., which that page already knows how to
  // render — including the refusal above, and every other OAuth failure that
  // until now ended on a stranger's page.
  onAPIError: { errorURL: "/login" },

  databaseHooks: {
    user: {
      // The forms refuse a name over 100 characters or with a web address in
      // it (src/lib/display-name.ts); a request sent to the auth API directly,
      // or an OAuth profile, never meets a form. Here the name is capped, and
      // one with a web address is replaced, rather than the request refused,
      // so a sign-in never fails over it.
      update: {
        before: async (data) => {
          if (typeof data.name !== "string") return
          const name = cleanDisplayName(data.name)
          if (name !== data.name) return { data: { ...data, name } }
        },
      },
      create: {
        before: async (user) => {
          // The language in use at sign-up, so the first email is in it already.
          const data = { ...user, locale: await chosenLocale() }
          if (typeof user.name !== "string") return { data }
          const cleaned = cleanDisplayName(user.name)
          // Same fallback as the sign-up form: the local part of the address.
          const name = cleaned || (user.email ?? "").split("@")[0]
          return { data: { ...data, name } }
        },
        // Google, GitHub and the magic link arrive verified. A sign-up with a
        // password is welcomed once the address is confirmed, not before:
        // until then it may belong to somebody who never heard of this site.
        after: async (user) => {
          if (user.emailVerified) await welcome(user)
        },
      },
    },
    session: {
      create: {
        // No session from an emailed link alone for an account with 2FA on.
        // The rule and why it lives here: src/lib/email-only-sign-in.ts.
        // Returning false makes Better Auth refuse the session: the magic link
        // lands on /login with an error, and the password plus code still works.
        before: async (session, ctx) => {
          const path = ctx?.path
          if (!path) return
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { twoFactorEnabled: true },
          })
          if (refusesEmailOnlySession({ path, twoFactorEnabled: !!user?.twoFactorEnabled })) {
            return false
          }
        },
      },
    },
  },

  plugins: [
    // Magic link needs email configured (emailEnabled()); without it the form is hidden in
    // the UI and the plugin is not registered. The client plugin is registered
    // unconditionally: it only adds methods, and its types come from the type
    // of the plugin rather than from this array.
    ...(emailEnabled()
      ? [
          magicLink({
            expiresIn: 15 * 60, // link valid for 15 minutes
            // Stored as a hash, not as the token itself. Whoever reads the
            // database, from a leaked backup to a bug elsewhere, finds nothing
            // that opens an account. It is also one of the mitigations named by
            // GHSA-965c-763c-88jm, fixed in Better Auth 1.7.7, where an OAuth
            // state value was accepted as a magic link token: with tokens
            // hashed, the two can no longer meet in storage. Keep the global
            // `verification.storeIdentifier` unset (or "plain") for that to hold.
            storeToken: "hashed",
            sendMagicLink: async ({ email, url }, ctx) => {
              // A request sent straight to /api/auth/sign-in/magic-link never
              // meets the server action, so its check is repeated here: no
              // link for a 2FA account (the session would be refused anyway,
              // see databaseHooks.session). It stays silent, so the endpoint
              // answers like the form and cannot be used to learn who has 2FA.
              // From the action (no incoming request here) it already ran.
              const user = await prisma.user.findUnique({
                where: { email: email.trim().toLowerCase() },
                select: { twoFactorEnabled: true, locale: true },
              })
              if (ctx?.request && user?.twoFactorEnabled) return
              const { sendMagicLinkEmail } = await import("@/lib/email")
              await sendMagicLinkEmail(email, await languageOf(user), url)
            },
          }),
        ]
      : []),
    // Two-factor authentication (2.2). Registered unconditionally: nobody is
    // asked for a second factor until they turn one on themselves, and the
    // table is empty until then.
    twoFactor({
      // The name the user will read INSIDE their authenticator app, forever.
      // It has to come from config: a clone that renames itself would otherwise
      // ship its users a code labelled with somebody else's product.
      issuer: siteConfig.name,
      totpOptions: { digits: 6 },
      // Default, written out because it is the line that prevents lock-outs:
      // enabling stores an unverified secret, and only a correct code flips it
      // on. Set it to true and an interrupted setup leaves the account asking
      // for codes from an authenticator that was never actually paired.
      skipVerificationOnEnable: false,
      backupCodeOptions: {
        // Default is "plain". These codes each open the account on their own,
        // so they are stored encrypted with AUTH_SECRET instead.
        storeBackupCodes: "encrypted",
        // The library's own generator mixes upper case, lower case and digits,
        // which is unreadable on the piece of paper we ask people to keep. See
        // src/lib/backup-codes.ts.
        customBackupCodesGenerate: generateBackupCodes,
      },
    }),
    ...(process.env.NODE_ENV === "development" ? [devLogin()] : []),
    // MUST stay last. Server actions cannot set cookies the way a route
    // handler does, so without this a sign-in from an action succeeds, returns
    // a session, and sets nothing: the user lands on the dashboard signed out.
    // It is the quietest failure in this whole migration.
    nextCookies(),
  ],
})
