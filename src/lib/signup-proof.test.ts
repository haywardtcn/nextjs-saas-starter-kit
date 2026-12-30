import { describe, expect, it } from "vitest"
import { keepsExistingAccess, signupProofCookieName } from "./signup-proof"

describe("keepsExistingAccess", () => {
  it("keeps the password when the link is opened in the browser that signed up", () => {
    expect(keepsExistingAccess({ userId: "u1", cookieUserId: "u1" })).toBe(true)
  })

  it("keeps it for a browser already signed in to that account", () => {
    expect(keepsExistingAccess({ userId: "u1", sessionUserId: "u1" })).toBe(true)
  })

  // The attack: a stranger signed up with this address, the owner clicks.
  it("does not keep it when nothing ties this browser to the sign-up", () => {
    expect(keepsExistingAccess({ userId: "u1" })).toBe(false)
  })

  it("does not take proof of another account for proof of this one", () => {
    expect(keepsExistingAccess({ userId: "u1", cookieUserId: "u2", sessionUserId: "u3" })).toBe(false)
  })
})

describe("signupProofCookieName", () => {
  // Browsers refuse a __Host- cookie over plain http, which would silently
  // drop every password chosen while developing.
  it("uses the __Host- prefix only where the site is served over https", () => {
    expect(signupProofCookieName("https://app.example.com")).toBe("__Host-signup-proof")
    expect(signupProofCookieName("http://localhost:3000")).toBe("signup-proof")
    expect(signupProofCookieName(undefined)).toBe("signup-proof")
  })
})
