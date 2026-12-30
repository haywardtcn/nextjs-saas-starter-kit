"use client"

import { useEffect } from "react"
import { useLocale } from "next-intl"

/**
 * Keeps `<html lang>` in step with the page.
 *
 * The root layout writes it, and a root layout is not rendered again when you
 * follow a link: from an English page to a Chinese one the attribute would stay
 * `en`, and a screen reader would read Chinese with an English voice.
 */
export function DocumentLanguage() {
  const locale = useLocale()
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return null
}
