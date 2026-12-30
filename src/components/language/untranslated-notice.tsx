import { Languages } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { languageName } from "@/i18n/language-name"
import { routing } from "@/i18n/routing"
import { cn } from "@/lib/utils"

/**
 * Says, in the reader's language, that the text below is the English original.
 * Nothing on the English page. For content that is not in the message files:
 * a guide, a blog post, the changelog, the legal pages.
 */
export function UntranslatedNotice({ className }: { className?: string }) {
  const t = useTranslations("language")
  const locale = useLocale()
  if (locale === routing.defaultLocale) return null
  return (
    <div
      className={cn(
        "not-prose flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground",
        className
      )}
      lang={locale}
    >
      <Languages className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <p>{t("notTranslated", { language: languageName(locale) })}</p>
    </div>
  )
}
