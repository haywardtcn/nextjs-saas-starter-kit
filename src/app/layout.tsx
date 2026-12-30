import type { Metadata } from "next"
import { headers } from "next/headers"
import { Geist, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { Toaster } from "@/components/ui/sonner"
import { NavigationOverlay } from "@/components/navigation-overlay"
import { siteConfig } from "@/config/site"
import { siteDescription, siteTagline } from "@/config/site-text"
import { brandOverrideCss } from "@/config/brand"
import { getLocale, getMessages, getTranslations } from "next-intl/server"
import { NextIntlClientProvider } from "next-intl"
import { CookieBanner } from "@/components/consent/cookie-banner"
import { isKitSite } from "@/config/kit"
import { MESSAGE_SCOPES, pickMessages } from "@/i18n/scopes"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  return {
    // Absolute base for every relative URL in the metadata: without it the
    // generated Open Graph image and canonical resolve against the request host,
    // which on a preview deployment means a share preview advertising a
    // throwaway domain.
    metadataBase: new URL(siteConfig.url),
    // `seoTitle` wins when set, so the words people search can lead the title
    // without touching the tagline that reads on the page. Unset, nothing
    // changes: the title stays "name | tagline".
    title: siteConfig.seoTitle ?? `${siteConfig.name} | ${await siteTagline(locale)}`,
    description: await siteDescription(locale),
  }
}

// Applies the stored/system theme before first paint — inline and blocking
// on purpose, so a dark-mode visitor never sees a light flash.
const themeInit =
  "(function(){var t=localStorage.getItem('theme');if(t==='dark'||(t===null&&window.matchMedia('(prefers-color-scheme:dark)').matches)){document.documentElement.classList.add('dark')}})()"

// Same trick for the dashboard sidebar: restore the collapsed state before
// first paint (toggled by SidebarCollapseToggle, styled via the
// `sidebar-collapsed:` variant).
const sidebarInit =
  "try{if(localStorage.getItem('sidebar-collapsed')==='1')document.documentElement.classList.add('sidebar-collapsed')}catch(e){}"

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const brandCss = brandOverrideCss()
  // Set by src/proxy.ts. Reading it here also makes every page dynamic, which
  // the policy needs: a page rendered at build time has no nonce on its scripts,
  // and the browser would refuse all of them.
  const nonce = (await headers()).get("x-nonce") ?? undefined
  // Read from the request instead of hardcoded. This layout sits above
  // `[locale]` so it cannot take the segment as a param, but the locale is
  // already resolved when it renders. Outside the localized surface (dashboard,
  // admin, sign-in) it is the one the reader chose (src/i18n/preference.ts).
  const locale = await getLocale()
  const tCommon = await getTranslations("common")
  return (
    // data-scroll-behavior: globals.css scrolls smoothly for the #section
    // links, and since Next 16 the router only switches that off during a
    // page change when this attribute asks it to. Without it, going from a
    // scrolled page to another animated from the old position and stopped
    // wherever the new page's height left it, often on a section.
    <html
      lang={locale}
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        {/* Browsers hide the nonce once the page is parsed, so React sees a
            difference that is not one. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `${themeInit};${sidebarInit}` }} />
        {brandCss && <style dangerouslySetInnerHTML={{ __html: brandCss }} />}
        {/* Sits at the root, not inside `[locale]`, so that client components
            in the dashboard, the admin panel and the sign-in pages can read
            translations too.
            Each area has its own provider with only the strings its client
            components read; this one keeps what the root layout, the 404 and
            the sign-in pages need (src/i18n/scopes.ts). */}
        <NextIntlClientProvider messages={pickMessages(await getMessages(), MESSAGE_SCOPES.root)}>
          {children}
          {/* Inside the provider: the loader's screen-reader text is translated. */}
          <NavigationOverlay />
          {/* Renders nothing unless NEXT_PUBLIC_COOKIE_CONSENT="true" (src/lib/consent.ts).
              The policy link is decided here because KIT_SITE is server-only. */}
          <CookieBanner policyHref={isKitSite ? "/privacy#cookies" : "/cookies"} />
        </NextIntlClientProvider>
        <Toaster containerAriaLabel={tCommon("notifications")} />
        {/* Vercel Analytics, unless this deployment says otherwise. It ships
            mounted because that is the useful default on Vercel, and it can be
            turned off without editing the layout: a kit that sends data from
            someone else's product should at least let them decline. */}
        {process.env.NEXT_PUBLIC_DISABLE_ANALYTICS !== "true" && <Analytics />}
      </body>
    </html>
  )
}
