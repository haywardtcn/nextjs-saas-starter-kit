import { getTranslations } from "next-intl/server"
import { isKitSite } from "@/config/kit"
import { siteConfig } from "@/config/site"

const OWN = {
  tagline: process.env.NEXT_PUBLIC_BRAND_TAGLINE,
  description: process.env.NEXT_PUBLIC_BRAND_DESCRIPTION,
}

/**
 * The tagline or the description of the site, in the language of the page.
 *
 * What you set in the environment wins in every language: it is your sentence,
 * and showing a translated placeholder beside it would describe another product.
 * To have one per language, leave the variable empty and write each in its
 * message file, under `site`.
 */
export function siteText(kind: "tagline" | "description", translated: string): string {
  if (isKitSite) return siteConfig[kind]
  return OWN[kind] || translated || siteConfig[kind]
}

export async function siteTagline(locale: string): Promise<string> {
  const t = await getTranslations({ locale, namespace: "site" })
  return siteText("tagline", t("tagline"))
}

export async function siteDescription(locale: string): Promise<string> {
  const t = await getTranslations({ locale, namespace: "site" })
  return siteText("description", t("description"))
}
