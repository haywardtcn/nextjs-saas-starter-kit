import { defineRouting } from "next-intl/routing"

/**
 * Locale routing for the public site.
 *
 * **The public pages carry their language in the URL, the rest does not.**
 * `/zh-HK/pricing` exists; `/zh-HK/dashboard` does not. The dashboard, the
 * admin panel, the sign-in pages and the API live outside `[locale]`, because
 * `src/proxy.ts` matches private routes by prefix, and a locale segment in front
 * of `/dashboard` would stop those prefixes from matching. They are translated
 * all the same: with no language in the address, theirs comes from the reader's
 * choice (`src/i18n/preference.ts`).
 */
export const routing = defineRouting({
  locales: ["en", "it", "zh-HK"],
  defaultLocale: "en",

  /**
   * `as-needed` keeps English URLs exactly as they are today: `/pricing`, not
   * `/en/pricing`. Only non-default locales carry a prefix, so adding a
   * language never invalidates the URLs you already have indexed.
   */
  localePrefix: "as-needed",

  /**
   * No automatic redirect based on `Accept-Language`. A visitor who lands on an
   * English URL stays there, and switches language from a visible control.
   * Guessing from browser headers sends people to a page they did not ask for
   * and makes a shared link resolve differently for each reader.
   */
  localeDetection: false,

  /**
   * next-intl's own cookie follows the last page opened, so reading one English
   * post would turn the dashboard English. Ours changes when somebody chooses a
   * language: see `src/i18n/preference.ts`.
   */
  localeCookie: false,

  /**
   * No `Link: rel="alternate"` header on every response. next-intl would add
   * one to every page pointing at its `/it/` twin, translated or not, and an
   * untranslated page there is the English text under `lang="it"`: a
   * "translation" search engines can only discard. Pages declare their real
   * languages in their metadata instead (`localeAlternates()` in
   * src/i18n/alternates.ts), and the sitemap lists them.
   */
  alternateLinks: false,
})

export type Locale = (typeof routing.locales)[number]

/**
 * The languages the whole product is written in: every key of `en.json`, which
 * `complete.test.ts` checks. The language menu offers these, and only these can
 * be the language of the dashboard and of the emails.
 *
 * A language in `locales` and not here covers part of the site, as Italian does
 * with the docs. It is offered there and nowhere else.
 */
export const appLocales = ["en", "zh-HK"] as const satisfies readonly Locale[]

export type AppLocale = (typeof appLocales)[number]

/** `routing.defaultLocale` as an app language. The default is always complete. */
export const defaultAppLocale: AppLocale = "en"
