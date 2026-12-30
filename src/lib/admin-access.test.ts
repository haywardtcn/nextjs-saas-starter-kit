import { describe, expect, it } from "vitest"
import { adminAccess } from "./admin-access"

describe("adminAccess", () => {
  it("gives nothing without the role, second factor or not", () => {
    expect(adminAccess(null, true)).toBe("none")
    expect(adminAccess({ role: "USER", twoFactorEnabled: true }, true)).toBe("none")
  })

  it("asks an admin for a second factor in production", () => {
    expect(adminAccess({ role: "ADMIN", twoFactorEnabled: false }, true)).toBe("second-factor")
    expect(adminAccess({ role: "ADMIN", twoFactorEnabled: true }, true)).toBe("full")
  })

  it("does not in development, where the one-click sign-in has no password", () => {
    expect(adminAccess({ role: "ADMIN", twoFactorEnabled: false }, false)).toBe("full")
  })
})
