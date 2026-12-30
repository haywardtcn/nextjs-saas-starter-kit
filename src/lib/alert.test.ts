import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const sendOwnerAlert = vi.fn()
vi.mock("@/lib/email", () => ({ sendOwnerAlert: (...a: unknown[]) => sendOwnerAlert(...a) }))

const { alertOwner, alertRecipient } = await import("./alert")

beforeEach(() => {
  sendOwnerAlert.mockReset()
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.stubEnv("RESEND_API_KEY", "re_placeholder")
  vi.stubEnv("ALERT_EMAIL", "owner@example.com")
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe("alertRecipient", () => {
  it("prefers ALERT_EMAIL, then the contact address, then nobody", () => {
    expect(alertRecipient({ ALERT_EMAIL: "a@x.co", NEXT_PUBLIC_CONTACT_EMAIL: "b@x.co" })).toBe("a@x.co")
    expect(alertRecipient({ ALERT_EMAIL: "", NEXT_PUBLIC_CONTACT_EMAIL: "b@x.co" })).toBe("b@x.co")
    expect(alertRecipient({})).toBeNull()
  })
})

describe("alertOwner", () => {
  it("logs and emails", async () => {
    await alertOwner("k1", "Paid, nothing granted", { event: "evt_1" })
    expect(console.error).toHaveBeenCalled()
    expect(sendOwnerAlert).toHaveBeenCalledWith("owner@example.com", "Paid, nothing granted", { event: "evt_1" })
  })

  it("emails the same problem once, however often Stripe retries", async () => {
    await alertOwner("k2", "x")
    await alertOwner("k2", "x")
    expect(sendOwnerAlert).toHaveBeenCalledOnce()
    expect(console.error).toHaveBeenCalledTimes(2)
  })

  it("still logs when email is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "")
    await alertOwner("k3", "x")
    expect(console.error).toHaveBeenCalled()
    expect(sendOwnerAlert).not.toHaveBeenCalled()
  })

  it("never throws, even when the email fails", async () => {
    sendOwnerAlert.mockRejectedValue(new Error("down"))
    await expect(alertOwner("k4", "x")).resolves.toBeUndefined()
  })
})
