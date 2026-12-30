/**
 * Who chose the password on an account whose address was never verified?
 *
 * Anybody can sign up with somebody else's address and a password of their
 * own. The owner of the mailbox then receives a verification link, clicks it,
 * and the account becomes theirs in every visible way, while the stranger's
 * password still opens it. Clicking the link proves who reads the mailbox. It
 * says nothing about who typed the password.
 *
 * So the browser that signed up keeps a cookie naming the account it created.
 * When the link is opened there, the same person did both things and nothing
 * changes. Opened anywhere else, whatever was attached to the account before
 * the proof (password, provider links, sessions, second factor) is removed,
 * and the owner is asked to choose a password. Better Auth does the same on a
 * magic link, with no exception for the browser; on /verify-email it does
 * nothing, which is the gap this closes.
 *
 * The cookie is not signed because there is nothing to forge: it matters only
 * in the browser of whoever clicks, and nobody can set a cookie in there from
 * outside. `__Host-` closes the one exception, a sibling subdomain.
 */

/** As long as the verification link itself (Better Auth's default). */
export const SIGNUP_PROOF_MAX_AGE = 60 * 60

export function signupProofCookieName(appUrl = process.env.NEXT_PUBLIC_APP_URL): string {
  return appUrl?.startsWith("https://") ? "__Host-signup-proof" : "signup-proof"
}

export type VerificationClick = {
  /** The account being verified. */
  userId: string
  /** The account named by the sign-up cookie of this browser, if any. */
  cookieUserId?: string
  /** The account this browser is signed in to, if any. */
  sessionUserId?: string
}

/** True when what is already on the account belongs to whoever clicked. */
export function keepsExistingAccess({ userId, cookieUserId, sessionUserId }: VerificationClick): boolean {
  return cookieUserId === userId || sessionUserId === userId
}
