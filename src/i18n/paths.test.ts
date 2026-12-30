import { describe, expect, it } from "vitest"
import { isLocalized, localeInPath, localizedPath, siteHref } from "./paths"

describe("localizedPath", () => {
  it("writes the home without a trailing slash, which would be a redirect", () => {
    expect(localizedPath("/", "zh-HK")).toBe("/zh-HK")
    expect(localizedPath("/#pricing", "zh-HK")).toBe("/zh-HK#pricing")
    expect(localizedPath("/?a=1", "zh-HK")).toBe("/zh-HK?a=1")
    expect(localizedPath("/", "en")).toBe("/")
  })
})

describe("siteHref", () => {
  it("keeps a reader in their language on every public page", () => {
    expect(siteHref("/pricing", "zh-HK")).toBe("/zh-HK/pricing")
    expect(siteHref("/docs/billing#plans", "zh-HK")).toBe("/zh-HK/docs/billing#plans")
    expect(siteHref("/pricing", "en")).toBe("/pricing")
  })

  // The proxy matches these by prefix, so `/zh-HK/dashboard` would be neither
  // protected nor served.
  it("never prefixes a private area or a sign-in page", () => {
    for (const path of ["/dashboard", "/dashboard/billing", "/admin", "/login", "/signup", "/api/auth"]) {
      expect(siteHref(path, "zh-HK")).toBe(path)
      expect(isLocalized(path)).toBe(false)
    }
  })

  it("leaves the docs behind in a language only the docs are written in", () => {
    expect(siteHref("/docs/billing", "it")).toBe("/it/docs/billing")
    expect(siteHref("/docs", "it")).toBe("/it/docs")
    expect(siteHref("/pricing", "it")).toBe("/pricing")
  })

  it("does not touch an address outside the site", () => {
    expect(siteHref("https://example.com/pricing", "zh-HK")).toBe("https://example.com/pricing")
    expect(siteHref("#faq", "zh-HK")).toBe("#faq")
  })
})

describe("localeInPath", () => {
  it("reads a language only where the address names one the product has", () => {
    expect(localeInPath("/zh-HK")).toBe("zh-HK")
    expect(localeInPath("/zh-HK/pricing")).toBe("zh-HK")
    expect(localeInPath("/it/docs")).toBeNull()
    expect(localeInPath("/pricing")).toBeNull()
    expect(localeInPath("/en/pricing")).toBeNull()
  })
})
