import { describe, expect, it } from "vitest"
import { contentSecurityPolicy } from "./csp"

const policy = (over = {}) => contentSecurityPolicy({ nonce: "abc", development: false, https: true, ...over })
const directive = (name: string, text = policy()) => text.split("; ").find((d) => d.startsWith(`${name} `) || d === name)

describe("contentSecurityPolicy", () => {
  // The one line that matters: with either of these, an injected script runs.
  it("never allows inline scripts or eval in production", () => {
    expect(directive("script-src")).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic'")
  })

  it("allows eval and the dev server's socket only while developing", () => {
    expect(directive("script-src", policy({ development: true }))).toContain("'unsafe-eval'")
    expect(directive("connect-src")).toBe("connect-src 'self'")
  })

  it("keeps the page out of frames, and plugins and foreign base tags out of the page", () => {
    expect(directive("frame-ancestors")).toBe("frame-ancestors 'none'")
    expect(directive("object-src")).toBe("object-src 'none'")
    expect(directive("base-uri")).toBe("base-uri 'self'")
  })

  // On http://localhost it would send every asset to an https that is not there.
  it("upgrades requests only where the site is on https", () => {
    expect(directive("upgrade-insecure-requests")).toBeDefined()
    expect(directive("upgrade-insecure-requests", policy({ https: false }))).toBeUndefined()
  })
})
