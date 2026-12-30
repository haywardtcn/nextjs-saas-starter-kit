import type { ComponentProps } from "react"
import Link from "next/link"
import { useLocale } from "next-intl"
import { siteHref } from "@/i18n/paths"

/**
 * `next/link` for any page of the site, in the reader's language.
 *
 * Write the plain address, `/pricing` or `/login`: the prefix is added where
 * the page has one and left out where it does not (`siteHref`). Works in server
 * and client components alike.
 */
export function SiteLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  return <Link href={siteHref(href, useLocale())} {...props} />
}
