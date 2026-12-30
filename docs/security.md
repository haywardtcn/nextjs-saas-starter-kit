# Security

What the kit protects by itself, and the few places where a change of yours can undo it.

## Content-Security-Policy

Every page is sent with a policy that tells the browser which scripts it may run: the ones carrying a random value (a nonce) made for that request. A script injected through a bug does not have it, so it does not run. The policy is in `src/lib/csp.ts`, and `src/proxy.ts` adds it.

| You add | What to do |
|---|---|
| A script with `next/script` | Nothing: Next puts the nonce on it |
| An inline `<script>` of your own | Give it `nonce={(await headers()).get("x-nonce") ?? undefined}` |
| An embedded video or widget in an iframe | Add its host to a `frame-src` line |
| A call from the browser to another domain | Add the host to `connect-src` |
| Another provider for sign-in or payments | Add its host to `form-action` |

When the policy blocks something, the browser console says what and which line. **Pages are rendered on every request because of this**: a page built once and served to everybody cannot carry a value that changes each time. Do not cache the HTML in a CDN either.

## The admin panel

- **Two-factor authentication is required** in production. An admin without it is sent to Settings to turn it on. It needs a password on the account, so somebody who signs in only with Google or GitHub sets one first.
- **The role is read from the database on every page**, so a demoted admin is out at once.
- **The last admin cannot be demoted**, nor delete their account.
- **The activity log**, at `/admin/log`, records role changes and exports of the waitlist: who, when, and from which IP. To record an action of yours, add its name to `ADMIN_ACTIONS` in `src/lib/admin-log.ts` and call `recordAdminAction`.

Signing in with Google or GitHub does not ask for the code, here as everywhere ([why](./two-factor.md)): turn on two-factor authentication over there too. The log keeps email and IP addresses, so mention it in your privacy policy.

## What is encrypted

Passwords are hashed with bcrypt. Two-factor secrets, backup codes and the access tokens from Google and GitHub are encrypted with `AUTH_SECRET`. Changing that variable signs everybody out and makes them unreadable.

## Elsewhere

- [Rate limiting](./rate-limiting.md): how many tries, per IP and per address.
- [Authentication](./authentication.md): confirming an address before the first sign-in.
- [Backups](./backups.md): copying the database, and proving that the copy works.
