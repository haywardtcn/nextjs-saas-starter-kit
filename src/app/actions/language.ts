"use server"

import { cookies } from "next/headers"
import { isAppLocale } from "@/i18n/paths"
import { LOCALE_COOKIE, LOCALE_COOKIE_OPTIONS } from "@/i18n/preference"
import { getCurrentUser } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

/**
 * Remembers a language: in this browser, and on the account when signed in,
 * which is where the emails read it from.
 */
export async function setLanguage(locale: string) {
  if (!isAppLocale(locale)) return
  ;(await cookies()).set(LOCALE_COOKIE, locale, LOCALE_COOKIE_OPTIONS)

  const user = await getCurrentUser()
  if (user) await prisma.user.update({ where: { id: user.id }, data: { locale } })
}
