import { getMessages } from "next-intl/server"
import { NextIntlClientProvider } from "next-intl"
import { DocumentLanguage } from "@/components/language/document-language"
import { LanguageSwitch } from "@/components/language/language-switch"
import { MESSAGE_SCOPES, pickMessages } from "@/i18n/scopes"

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    // A provider of its own, though the root one has the same strings: the root
    // layout is not rendered again on the way here from a page in another
    // language, and would leave this one with the old ones.
    <NextIntlClientProvider messages={pickMessages(await getMessages(), MESSAGE_SCOPES.root)}>
      <DocumentLanguage />
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-muted/40">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-grid" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[500px] bg-glow" />
        <div className="absolute right-4 top-4 z-10">
          <LanguageSwitch />
        </div>
        <div className="relative w-full max-w-md px-4 py-16">{children}</div>
      </div>
    </NextIntlClientProvider>
  )
}
