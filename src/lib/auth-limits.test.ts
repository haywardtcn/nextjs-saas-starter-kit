import { beforeEach, describe, expect, it, vi } from "vitest"

let ip = ""
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": ip }) }))

const { allowAuthAttempt, authLimitForPath, AUTH_LIMITS } = await import("./auth-limits")

let n = 0
beforeEach(() => {
  ip = `203.0.113.${++n}`
})

describe("allowAuthAttempt", () => {
  it("stops one address, whatever machine asks and however it is written", async () => {
    for (let i = 0; i < AUTH_LIMITS.reset.address; i++) {
      ip = `198.51.100.${i}`
      expect(await allowAuthAttempt("reset", "a@example.com")).toBe(true)
    }
    ip = "198.51.100.99"
    expect(await allowAuthAttempt("reset", " A@Example.com ")).toBe(false)
  })

  it("stops one machine walking a list of addresses", async () => {
    for (let i = 0; i < AUTH_LIMITS.signup.ip; i++) {
      expect(await allowAuthAttempt("signup", `u${i}@example.com`)).toBe(true)
    }
    expect(await allowAuthAttempt("signup", "next@example.com")).toBe(false)
  })

  it("does not let a refused machine use up somebody's tries", async () => {
    for (let i = 0; i < AUTH_LIMITS.magic.ip; i++) await allowAuthAttempt("magic", `m${i}@example.com`)
    for (let i = 0; i < 10; i++) await allowAuthAttempt("magic", "victim@example.com")
    ip = "192.0.2.200"
    expect(await allowAuthAttempt("magic", "victim@example.com")).toBe(true)
  })
})

describe("authLimitForPath", () => {
  it("covers every endpoint that takes a password or sends an email to an address", () => {
    expect(authLimitForPath("/sign-in/email")).toBe("signin")
    expect(authLimitForPath("/request-password-reset")).toBe("reset")
    expect(authLimitForPath("/get-session")).toBeNull()
  })
})
