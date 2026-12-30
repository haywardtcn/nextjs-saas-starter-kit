/**
 * The Content-Security-Policy: what the browser may load and run on our pages.
 *
 * Its job is the day an injection gets through. A script the attacker writes
 * into the page has no nonce, so the browser refuses to run it. That is also
 * why there is no list of script hosts to maintain: a script that has the nonce
 * may load others ('strict-dynamic'), and nothing else may.
 *
 * To load something new, add its host here: an embedded video to `frame-src`,
 * an API called from the browser to `connect-src`. A <Script> needs nothing
 * beyond its nonce, which Next adds by itself. See docs/security.md.
 */
export function contentSecurityPolicy({ nonce, development, https }: { nonce: string; development: boolean; https: boolean }): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // React rebuilds server stack traces with eval while developing, only then.
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(development ? ["'unsafe-eval'"] : [])],
    // Styles stay open: React's style={{}} and the toasts write them inline, and
    // a style cannot run code.
    "style-src": ["'self'", "'unsafe-inline'"],
    // Any https host, because a profile photo comes from wherever the provider keeps it.
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", ...(development ? ["ws:"] : [])],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    // Where a form may end up, redirects included: without JavaScript, signing
    // in and paying are plain form posts that finish on these sites.
    "form-action": [
      "'self'",
      "https://accounts.google.com",
      "https://github.com",
      "https://checkout.stripe.com",
      "https://billing.stripe.com",
    ],
    "frame-ancestors": ["'none'"],
    ...(https ? { "upgrade-insecure-requests": [] } : {}),
  }
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(" "))
    .join("; ")
}
