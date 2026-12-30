import { appLocales, routing, type AppLocale } from "./routing"

/**
 * Everything that must never carry a locale prefix.
 *
 * Two kinds of thing end up here. The private areas and the sign-in pages,
 * which live outside `src/app/[locale]/` by design. And the root level
 * metadata routes, which Next serves from `src/app/` directly: prefixing those
 * asks for `/en/sitemap.xml`, which does not exist, so the file 404s instead of
 * being served. That failure is quiet in the worst way, since nothing links to
 * a favicon or a sitemap from inside the app.
 *
 * Adding a file at the root of `src/app/` means adding it here too. The proxy
 * reads this list to decide what to rewrite, and `SiteLink` to decide what to
 * prefix, so a link can never point at an address the proxy does not serve.
 */
export const UNLOCALIZED = [
  // Private areas and auth, matched by prefix.
  "/dashboard",
  "/admin",
  "/api",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-request",
  "/verified",
  "/2fa",
  // Root level metadata routes.
  "/sitemap.xml",
  "/robots.txt",
  "/llms.txt",
  "/icon",
  "/opengraph-image",
  // Share images of pages under [locale], served at their own address.
  "/og",
  // The text behind the site search, one file per index.
  "/search-index",
] as const

/** True for a path that lives under `[locale]`, so its language is in the URL. */
export function isLocalized(pathname: string): boolean {
  return !UNLOCALIZED.some((prefix) => pathname.startsWith(prefix))
}

/** True for a language the whole product is written in, not only the docs. */
export function isAppLocale(value: unknown): value is AppLocale {
  return (appLocales as readonly unknown[]).includes(value)
}

/** `/pricing` in `en`, `/it/pricing` in `it`. The `as-needed` rule, once. */
export function localizedPath(path: string, locale: string): string {
  if (locale === routing.defaultLocale) return path
  // The home is `/it`, not `/it/`, which Next answers with a redirect.
  return `/${locale}${path.replace(/^\/(?=$|[?#])/, "")}`
}

/**
 * Where a link written as `/pricing` goes for somebody reading in `locale`.
 *
 * A language the product is written in follows the reader everywhere it can.
 * One that covers only the docs stays in the docs: carrying `/it` to a pricing
 * page nobody translated would show English text at an Italian address.
 */
export function siteHref(href: string, locale: string): string {
  if (!href.startsWith("/") || !isLocalized(href)) return href
  if (isAppLocale(locale) || /^\/docs(?=$|[/?#])/.test(href)) return localizedPath(href, locale)
  return href
}

/**
 * The language to remember for a visitor who opened `pathname` having never
 * chosen one: `/zh-HK/pricing` says Chinese, `/pricing` says nothing.
 */
export function localeInPath(pathname: string): AppLocale | null {
  const first = pathname.split("/")[1]
  return first !== routing.defaultLocale && isAppLocale(first) ? first : null
}
