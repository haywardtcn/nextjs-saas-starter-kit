import { createNavigation } from "next-intl/navigation"
import { routing } from "./routing"

/**
 * Locale aware navigation, for the parts of the site that have translations.
 *
 * These wrappers keep the current locale when you move between pages: from
 * `/it/docs` a `<Link href="/docs/getting-started">` lands on
 * `/it/docs/getting-started`, and `usePathname()` gives you `/docs` rather
 * than `/it/docs`, so an "is this link active" check does not need to know
 * about prefixes.
 *
 * **`Link` is for the documentation section only.** It adds the prefix to
 * whatever it is given, and most of the site has addresses that must not carry
 * one: `/login`, `/dashboard`, or any page in a language only the docs are
 * written in. Everywhere else use `SiteLink`
 * (`src/components/language/site-link.tsx`), which knows the difference.
 *
 * **`usePathname` is for every client component under `[locale]`.** A component that
 * compares the path against something it knows, to highlight a link or hide a
 * header, is asking "which page is this", and the answer must not change with
 * the language. Read from `next/navigation` those comparisons silently stop
 * matching the moment a prefix appears, which is how the navbar kept showing
 * on the Italian docs while it was correctly hidden on the English ones.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing)
