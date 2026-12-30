import { redirect } from "next/navigation"
import { adminAccess } from "@/lib/admin-access"
import { prisma } from "@/lib/prisma"
import { getCurrentUser, type CurrentUser } from "./index"

/**
 * The gate of everything under /admin. The role and the second factor are read
 * from the database and not from the session, which can be a minute old: a
 * demoted admin is out at once.
 */
async function lookUp() {
  const user = await getCurrentUser()
  const row = user
    ? await prisma.user.findUnique({ where: { id: user.id }, select: { role: true, twoFactorEnabled: true } })
    : null
  return { user, access: adminAccess(row) }
}

/** For a page: the admin, or a redirect to what is missing. */
export async function requireAdmin(): Promise<CurrentUser> {
  const { user, access } = await lookUp()
  if (!user) redirect("/login")
  if (access === "second-factor") redirect("/dashboard/settings?error=admin-2fa")
  if (access !== "full") redirect("/dashboard")
  return user
}

/** For an action or an API route: the admin, or null to refuse. */
export async function getAdmin(): Promise<CurrentUser | null> {
  const { user, access } = await lookUp()
  return access === "full" ? user : null
}
