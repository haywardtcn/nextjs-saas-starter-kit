"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check, Languages } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { setLanguage } from "@/app/actions/language"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import { languageName } from "@/i18n/language-name"
import { usePathname } from "@/i18n/navigation"
import { isLocalized, localizedPath } from "@/i18n/paths"
import { appLocales } from "@/i18n/routing"

/**
 * Language menu for the public pages, the sign-in pages, the dashboard and the
 * admin panel. The docs have their own, which also lists the languages only
 * they are written in (`docs-language-switch.tsx`).
 *
 * The choice is saved first, then shown. On a public page the language is in
 * the address, so the same page opens at its other one, with a full load: the
 * root layout, and the messages it hands out, are not rendered again on a soft
 * navigation. Everywhere else the address stays and the page is asked for anew,
 * which keeps whatever was typed in a form.
 */
export function LanguageSwitch() {
  const t = useTranslations("language")
  const locale = useLocale()
  const pathname = usePathname()
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  if (appLocales.length < 2) return null

  function choose(target: string) {
    if (target === locale) return
    startTransition(async () => {
      await setLanguage(target)
      if (isLocalized(pathname)) {
        const { search, hash } = window.location
        window.location.assign(localizedPath(`${pathname}${search}${hash}`, target))
      } else {
        router.refresh()
      }
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("label")}
          disabled={pending}
          className="flex h-9 w-9 items-center justify-center rounded-[var(--radius)] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-60"
        >
          <Languages size={18} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[8rem]">
        {appLocales.map((value) => (
          <DropdownMenuItem key={value} lang={value} onSelect={() => choose(value)}>
            {languageName(value)}
            {locale === value && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
