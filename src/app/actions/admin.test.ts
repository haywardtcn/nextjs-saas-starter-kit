import { describe, expect, it, vi, beforeEach } from "vitest"

const session = vi.fn()
const updateMany = vi.fn()
const adminsLeft = vi.fn()
const logged = vi.fn()
const account = vi.fn()

// The library moved: what used to be `auth()` is `auth.api.getSession()`.
// Only the shape of the mock changes. Every assertion below is the one the
// 1.7 suite made, because the boundary still returns the same five fields.
vi.mock("@/auth", () => ({ auth: { api: { getSession: () => session() } } }))
vi.mock("next/headers", () => ({ headers: async () => new Headers() }))
vi.mock("@/lib/prisma", () => {
  const db = {
    user: {
      updateMany: (...args: unknown[]) => updateMany(...args),
      count: () => adminsLeft(),
      // The gate reads the caller's own row, the action the target's address.
      findUnique: () => account(),
      findUniqueOrThrow: async () => ({ id: "u1", email: "u1@example.com" }),
    },
    adminLog: { create: (...args: unknown[]) => logged(...args) },
  }
  return { prisma: { ...db, $transaction: (run: (tx: typeof db) => unknown) => run(db) } }
})
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

const { setUserRole } = await import("./admin")

const signedInAs = (id: string, role: string, twoFactorEnabled = true) => {
  session.mockResolvedValue({ user: { id, role, email: `${id}@example.com` } })
  account.mockResolvedValue({ role, twoFactorEnabled })
}
const asAdmin = () => signedInAs("admin-1", "ADMIN")

beforeEach(() => {
  session.mockReset()
  logged.mockReset()
  adminsLeft.mockReset().mockResolvedValue(1)
  updateMany.mockReset()
  updateMany.mockResolvedValue({ count: 1 })
})

describe("setUserRole", () => {
  it("refuses a caller who is not signed in", async () => {
    session.mockResolvedValue(null)
    await expect(setUserRole("u1", "ADMIN", "USER")).rejects.toThrow("Unauthorized")
    expect(updateMany).not.toHaveBeenCalled()
  })

  it("refuses a signed-in caller who is not an admin", async () => {
    signedInAs("u2", "USER")
    await expect(setUserRole("u1", "ADMIN", "USER")).rejects.toThrow("Unauthorized")
    expect(updateMany).not.toHaveBeenCalled()
  })

  it("promotes when the row still holds the role the admin was looking at", async () => {
    asAdmin()
    await expect(setUserRole("u1", "ADMIN", "USER")).resolves.toEqual({ role: "ADMIN" })
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "u1", role: "USER" },
      data: { role: "ADMIN" },
    })
  })

  /**
   * The defect this replaced: the action used to read the current role and
   * flip it. A page rendered before someone else promoted the same user still
   * showed "Make Admin", and clicking it demoted them, with a toast that said
   * "User promoted to USER".
   */
  it("refuses instead of demoting when the role moved under a stale page", async () => {
    asAdmin()
    updateMany.mockResolvedValue({ count: 0 })
    await expect(setUserRole("u1", "ADMIN", "USER")).rejects.toThrow(/changed since/)
  })

  it("refuses a request that would not change anything", async () => {
    asAdmin()
    await expect(setUserRole("u1", "ADMIN", "ADMIN")).rejects.toThrow(/already set/)
    expect(updateMany).not.toHaveBeenCalled()
  })

  it("never writes a role the caller did not ask for", async () => {
    // The role written comes from the argument, never from what the row holds:
    // that is the whole difference from the toggle this replaced.
    asAdmin()
    await setUserRole("u1", "USER", "ADMIN")
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "u1", role: "ADMIN" },
      data: { role: "USER" },
    })
  })

  it("refuses an admin without a second factor, in production", async () => {
    vi.stubEnv("NODE_ENV", "production")
    signedInAs("admin-1", "ADMIN", false)
    await expect(setUserRole("u1", "ADMIN", "USER")).rejects.toThrow("Unauthorized")
    vi.unstubAllEnvs()
  })

  // The session can be a minute old, the row is not.
  it("refuses somebody demoted a moment ago, whose session still says admin", async () => {
    asAdmin()
    account.mockResolvedValue({ role: "USER", twoFactorEnabled: true })
    await expect(setUserRole("u1", "ADMIN", "USER")).rejects.toThrow("Unauthorized")
  })

  it("refuses to demote the last admin", async () => {
    asAdmin()
    adminsLeft.mockResolvedValue(0)
    await expect(setUserRole("admin-1", "USER", "ADMIN")).rejects.toThrow(/last admin/)
    expect(logged).not.toHaveBeenCalled()
  })

  it("writes down who did it, to whom", async () => {
    asAdmin()
    await setUserRole("u1", "ADMIN", "USER")
    expect(logged).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "role-changed",
        actorEmail: "admin-1@example.com",
        targetEmail: "u1@example.com",
        detail: "ADMIN",
      }),
    })
  })
})
