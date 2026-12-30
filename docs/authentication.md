# Authentication

The kit ships four ways to sign in, all wired to the same `User` row so any combination works on one account. Better Auth with database sessions and the Prisma adapter (`src/auth.ts`). Sessions are rows, so revoking one is deleting it.

| Method | Requires | Notes |
|---|---|---|
| Google / GitHub OAuth | OAuth app credentials | See [OAuth providers](./oauth-providers.md) |
| Magic link (passwordless) | `RESEND_API_KEY` | One-time link by email, valid 15 minutes |
| Email + password | nothing | bcrypt-hashed, with a full reset flow |
| Dev login | `NODE_ENV=development` | One-click admin, never active in production |

On top of any of these, an account with a password can require a **second factor**. See [Two-factor authentication](./two-factor.md), which also says which of the four ways in ask for it and which do not.

## Magic link

The login page sends a one-time sign-in link ("Email me a sign-in link"). Under the hood it is the Better Auth magic link plugin with a custom `sendMagicLink`, so the email uses the same branded template as the transactional ones (`src/lib/email.ts`). Links are valid for 15 minutes and are single use.

If `RESEND_API_KEY` is not set, the button hides itself and the provider is not registered.

## Email + password

- **Sign up** (`/signup`): validated with Zod (`src/lib/password.ts`, 8 to 72 characters), hashed with bcrypt (cost 12, via pure-JS `bcryptjs`: no native build steps). When Resend is configured, nobody gets in before confirming the address: signup sends a verification link, valid for one hour, that also signs you in. Signing in with the right password before that sends a new link. Without Resend it signs you straight in.
- **A stranger cannot prepare an account for you.** Anybody can type your address at signup with a password of their own. If the link is opened in a browser other than the one that signed up, the password, sessions, provider links and second factor set before are removed, and you are asked to choose a password (`src/lib/signup-proof.ts`).
- **Sign in**: every failure mode (unknown email, OAuth-only account, wrong password) returns the same generic message, so the form cannot be used to probe which emails have accounts.
- **Reset** (`/forgot-password` → emailed link → `/reset-password`): tokens are random 32-byte values; the database stores only their SHA-256 hash. They expire after 30 minutes and are single-use (burned in the same transaction that swaps the password hash).

### Rate limiting, honestly

Sign-in, signup, magic link and reset requests are limited by default, in each instance's memory. What that protects, and how to share the limits between instances: [Rate limiting](./rate-limiting.md).

### A note on sessions

Sessions are **rows in the database**, one per sign-in, carrying the IP address and user agent they were created with. Revoking one is deleting it, which takes effect immediately and everywhere. Until v2.0 they were stateless JWTs with a `sessionVersion` counter faking that ability; the column is gone and so is the need for it.

One deliberate trade remains. `session.cookieCache` (60 seconds, in `src/auth.ts`) keeps the session in a signed cookie for a minute so that reading it does not hit the database on every request. A session revoked elsewhere can therefore stay alive on another device for up to that minute. Same window the old counter had, one config line instead of three files. Resetting a password still ends every other session at once (`revokeSessionsOnPasswordReset`), and the role is read from the row, so promoting or demoting somebody reaches a live session inside the same minute without signing them out.

### Active sessions, in Settings

Dashboard → Settings lists every session on the account with the device, browser and IP address it was created with, the current one marked, and a button to end any of the others. This is a view of rows that were already there since 2.0, not something new to keep.

The list is read from your own `Session` rows with Prisma, not through Better Auth's `listSessions`. That endpoint requires a session created within `freshAge` (a day by default) and answers "Session is not fresh" to anything older, which is the ordinary state of somebody who signed in yesterday. A card that exists for the moment you suspect a device is not yours cannot be the one that stops working after a day. Ending a session still goes through the library, which reads the session from the database rather than from the cookie cache.

Two more details are worth knowing. What the browser sends is `revokeSession`'s **session id**, never the token: the token is the credential, and a page that prints it hands a working session to anything that can read the DOM or a screenshot. And the device line is a reading of the user agent (`src/lib/user-agent.ts`), which is a string a client chooses freely: it is there to help somebody recognise their own laptop, not to prove anything.

You cannot end your own current session from the list, because the button for that is called "Log out" and already exists.

## Changing your email address

Dashboard → Settings → Sign-in methods. The address does not change when the form is submitted: it changes when the link sent to the **new** address is clicked, which is the only way to know that the person asking can read mail there.

A second message goes to the **old** address, telling it what was requested. It is not a veto, it is a warning: somebody who gets hold of a live session should not be able to move an account away quietly. If that message arrives and you did not ask for it, the password reset is the thing to do next.

The response is the same whether or not the new address already belongs to another account, for the same reason the sign-in form gives one message for every failure: a form that answers differently is a way of asking the site who is registered.

## Two-factor authentication

Any account with a password can add a code from an authenticator app, from Dashboard → Settings. What asks for the code, the backup codes and how to let somebody back in: [Two-factor authentication](./two-factor.md).

## Account linking

One user can sign in in several ways, on one account: [Account linking](./account-linking.md).

## Adding another OAuth provider

Google and GitHub are wired. For another one, see [OAuth providers](./oauth-providers.md#adding-another-oauth-provider).

## Teams and organizations

OpenStarterKit is built for one person running their product: every account, subscription and project belongs to a user, and the roles are `USER` and `ADMIN`. If your app needs teams, you have three options:

- **Build organizations yourself**, on top of the `User` model and the `@/lib/auth` boundary.
- **Use the [organization plugin](https://www.better-auth.com/docs/plugins/organization)** that ships with Better Auth: organizations, members, invitations and roles, with the interface and the billing left to you.
- **Use [OSK Pro](https://openstarterkit.dev/pro)**, which adds teams, roles, invitations and team billing on top of this kit.
