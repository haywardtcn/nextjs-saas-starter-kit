# Rate limiting

Sign-in, signup, magic link and reset requests go through a small fixed-window limiter (`src/lib/rate-limit.ts`). By default the counters live in each instance's memory, which on serverless means a request that lands on another instance starts from zero: treat that as a speed bump, not a wall, with bcrypt's cost as the real brute-force brake.

## A shared store

| Variable | Notes |
|---|---|
| `UPSTASH_REDIS_REST_URL` | Optional. Unset, the limits live in each instance's memory, which on serverless means a request that lands elsewhere starts from zero. |
| `UPSTASH_REDIS_REST_TOKEN` | Optional. Set both and the same counters move to Upstash Redis, shared by every instance and region. |

Since v2.2 the wall is two environment variables away. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` and the same counters move to Upstash Redis, shared by every instance and region. Both are optional by design, because a required variable would have made this release a major one for everybody who already cloned the kit, and nothing else changes: no client library is installed, it is two commands in one pipelined `fetch`.

If the shared store is configured but unreachable, the limiter falls back to the in-memory counter rather than failing in either direction. Refusing everybody would take the site down with the Redis; letting everybody through would drop the protection exactly when something is already wrong.

## The limits

Every number is per fifteen minutes. A request has to be under both.

| What | Per IP | Per address or account |
|---|---|---|
| Sign in with a password | 20 | 5 |
| Sign up, magic link, password reset, new verification link | 20 | 3 |
| Two-factor code at sign-in | 10 | the library locks the account after repeated failures |
| Contact form | 5 | - |
| Newsletter form | 5 | 3 |
| Checkout, billing portal | - | 20 |
| Creating and editing projects | - | 60 |
| Admin newsletter export | - | 10 |

The sign-in and email numbers are in `src/lib/auth-limits.ts`. They count the same whether a request comes from the forms or goes straight to `/api/auth`. Everything under `/api/auth` also has Better Auth's own limit per IP, in production.

The Stripe webhook has none, on purpose: its signature is checked before anything else, and a refused event would be a payment you do not hear about. To limit your own route, call `apiRateLimit("name", user.id, 20)` and return what it gives you.

## Behind a proxy

The IP is read from `x-forwarded-for`. Each proxy adds the address it saw at the end of that header, and a client can write anything in front, so the kit counts from the right: `TRUSTED_PROXY_COUNT` says how many proxies you run.

| Your setup | `TRUSTED_PROXY_COUNT` |
|---|---|
| Vercel, or one nginx, Caddy or load balancer | leave it empty (1) |
| Two proxies, such as Cloudflare in front of nginx | `2` |
| No proxy, the app answers the internet directly | `0` |

**Too high a number lets a visitor invent an address** and never meet the per-IP limits. With no address to read, all visitors share one count, so on a bare host a busy hour can lock the forms for everybody: put a proxy in front that sets the header.
