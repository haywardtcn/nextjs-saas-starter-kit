import { getSessionCookie, parseCookies } from "better-auth/cookies"
import { prisma } from "@/lib/prisma"
import { keepsExistingAccess, signupProofCookieName } from "@/lib/signup-proof"

/**
 * Runs just before an address is marked as verified (`beforeEmailVerification`
 * in src/auth.ts). Removes what was attached to the account before anyone
 * proved to own the mailbox, unless this browser shows it did the attaching.
 * The rule, and the attack it stops: src/lib/signup-proof.ts.
 */
export async function dropUnprovenAccess(userId: string, request: Request | undefined): Promise<void> {
  const headers = request?.headers
  const cookies = parseCookies(headers?.get("cookie") ?? "")

  // The cookie holds `token.signature`. The token is the secret half, so
  // finding its row is the check.
  const token = headers ? decodeURIComponent(getSessionCookie(headers) ?? "").split(".")[0] : ""
  const session = token
    ? await prisma.session.findFirst({
        where: { token, expiresAt: { gt: new Date() } },
        select: { userId: true },
      })
    : null

  const keep = keepsExistingAccess({
    userId,
    cookieUserId: cookies.get(signupProofCookieName()),
    sessionUserId: session?.userId,
  })
  if (keep) return

  await prisma.$transaction([
    prisma.account.deleteMany({ where: { userId } }),
    prisma.session.deleteMany({ where: { userId } }),
    prisma.twoFactor.deleteMany({ where: { userId } }),
    prisma.user.update({ where: { id: userId }, data: { twoFactorEnabled: false } }),
  ])
}
