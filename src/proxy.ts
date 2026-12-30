import { auth } from "@/auth"
import { NextRequest, NextResponse } from "next/server"
import { contentSecurityPolicy } from "@/lib/csp"
import createIntlMiddleware from "next-intl/middleware"
import { isLocalized, localeInPath } from "@/i18n/paths"
import { LOCALE_COOKIE, LOCALE_COOKIE_OPTIONS } from "@/i18n/preference"
import { routing } from "@/i18n/routing"

/**
 * Locale handling for the public surface only.
 *
 * The private areas below are matched by prefix, and a locale segment in front
 * of `/dashboard` would stop those prefixes from matching: `/it/dashboard`
 * would not look protected. Rather than teach every list here to strip a
 * locale, the private areas stay outside the prefix entirely, so those URLs do
 * not exist. Their language comes from the reader's choice instead, saved in a
 * cookie (`src/i18n/preference.ts`).
 */
const intlMiddleware = createIntlMiddleware(routing)

/** `/docs/billing.md` or `/it/docs/billing.md`. A language that does not exist gets the route's 404. */
const DOC_MARKDOWN = /^(?:\/([^/]+))?\/docs\/([^/]+)\.md$/

/**
 * Private surfaces, matched by prefix. Anything not listed here falls through
 * to the router, so a URL that does not exist renders your 404 page.
 *
 * This is a denylist on purpose. With the allowlist it replaced, every path
 * the list did not know about looked private: a typo like `/doc` instead of
 * `/docs` was bounced to `/login`, and an anonymous visitor never saw the 404
 * page at all. Loosening the proxy opens nothing, because each private area
 * already gates itself server-side: `(dashboard)/layout.tsx` and
 * `(admin)/layout.tsx` call `auth()` and redirect, and the private API routes
 * each return 401 on their own. Treat this file as defence in depth, and add
 * a prefix here when you add a private area outside `/dashboard`.
 */
const PROTECTED_ROUTES = ["/dashboard", "/api/checkout", "/api/billing"]
const ADMIN_ROUTES = ["/admin", "/api/admin"]
// `/2fa` belongs here for the same reason as the other two: it is a step on the
// way in, so somebody who already holds a session has nothing to do on it. The
// second factor is asked for BEFORE a session exists, which is why sending a
// signed-in visitor to the dashboard cannot interrupt a verification.
const AUTH_ROUTES = ["/login", "/signup", "/2fa"]

// Reading the session here means one database round trip per request, where
// the old JWT was verified in memory. `session.cookieCache` in src/auth.ts is
// what buys most of them back. Next.js 16 is what makes this possible at all:
// on older versions the proxy could only look at the cookie without validating
// it, which the Better Auth docs are blunt about ("THIS IS NOT SECURE").
//
// Either way this is a redirect layer, not the authorization: the real check
// lives in requireUser() and requireAdmin(), on the page.
//
// The session is read only on the routes in the three lists above. Nothing
// else here depends on it, and reading it on every request (the home, the
// blog, the docs, link prefetches, crawlers) cost a round trip and function
// time on each one: on Vercel that was most of a small site's CPU.
async function route(req: NextRequest) {
  const { pathname } = req.nextUrl
  // Hands the page the headers added below, the nonce among them.
  const next = () => NextResponse.next({ request: { headers: req.headers } })

  // A guide as Markdown, /docs/billing.md: see src/app/docs-markdown.
  const guide = DOC_MARKDOWN.exec(pathname)
  if (guide) {
    const [, locale = routing.defaultLocale, slug] = guide
    return NextResponse.rewrite(new URL(`/docs-markdown/${locale}/${slug}`, req.nextUrl))
  }

  const isAuthRoute = AUTH_ROUTES.some((r) => pathname.startsWith(r))
  const isAdminRoute = ADMIN_ROUTES.some((r) => pathname.startsWith(r))
  const isProtectedRoute = PROTECTED_ROUTES.some((r) => pathname.startsWith(r))

  const session =
    isAuthRoute || isAdminRoute || isProtectedRoute
      ? await auth.api.getSession({ headers: req.headers })
      : null
  const isLoggedIn = !!session
  const isAdmin = session?.user?.role === "ADMIN"

  // `/api/auth` and the inbound webhooks (e.g. Stripe) carry no session and
  // need no special case here: they are not in the lists above, so they pass.
  if (isAuthRoute && isLoggedIn) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl))
  }

  if (isAdminRoute) {
    if (!isLoggedIn) return NextResponse.redirect(new URL("/login", req.nextUrl))
    if (!isAdmin) return NextResponse.redirect(new URL("/dashboard", req.nextUrl))
    return next()
  }

  if (isProtectedRoute && !isLoggedIn) {
    return NextResponse.redirect(new URL("/login", req.nextUrl))
  }

  // Past the guards. Anything that is not a private area is public surface, so
  // it goes through locale resolution; the private areas keep the plain
  // response they have always had.
  if (!isLocalized(pathname)) {
    return next()
  }

  const response = intlMiddleware(req)
  // Somebody who arrives on a Chinese page and has chosen nothing yet gets a
  // Chinese sign-in page too. A choice already made is never overwritten: one
  // link in another language must not switch the whole app.
  const locale = localeInPath(pathname)
  if (locale && !req.cookies.has(LOCALE_COOKIE)) {
    response.cookies.set(LOCALE_COOKIE, locale, LOCALE_COOKIE_OPTIONS)
  }
  return response
}

/**
 * Every page gets the Content-Security-Policy, with a nonce of its own. Next
 * reads it from the request to mark its scripts, the browser from the response
 * to know which ones to run.
 */
export default async function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64")
  const policy = contentSecurityPolicy({
    nonce,
    development: process.env.NODE_ENV === "development",
    https: Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://")),
  })

  const headers = new Headers(req.headers)
  headers.set("x-nonce", nonce)
  headers.set("Content-Security-Policy", policy)

  const response = await route(new NextRequest(req, { headers }))
  response.headers.set("Content-Security-Policy", policy)
  return response
}

// Static files in public/ skip the proxy. Videos are listed too: without them
// next-intl took /videos/clip.mp4 for a page and answered 404.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm)$).*)"],
}
