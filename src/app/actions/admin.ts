"use server"

import type { Role } from "@prisma/client"

import { getAdmin } from "@/lib/auth/admin"
import { recordAdminAction } from "@/lib/admin-log"
import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"

/**
 * Sets a user's role to an explicit value.
 *
 * `seenRole` is the role the admin was looking at when they clicked. The write
 * only lands if the row still holds it, which is what stops a stale page from
 * undoing someone else's change: this used to flip whatever it found, so a
 * second admin clicking "Make Admin" on an already promoted user demoted them
 * instead, and said "promoted" while doing it.
 *
 * The role a session carries is re-read from the database at most a minute
 * after this returns (see the jwt callback in src/auth.ts), so the change
 * reaches the other person without them signing out.
 *
 * The last admin cannot be demoted, by themselves or by anybody: nobody would
 * be left to undo it, short of editing the database.
 */
export async function setUserRole(userId: string, nextRole: Role, seenRole: Role) {
  const user = await getAdmin()
  if (!user) {
    throw new Error("Unauthorized")
  }
  if (nextRole === seenRole) {
    throw new Error("Role is already set to that value")
  }

  // Serializable, so that two admins demoting each other at the same moment
  // cannot both be told that the other one remains: the database refuses one.
  await prisma.$transaction(
    async (tx) => {
      // updateMany, not update: `where` has to carry the expected role, and that
      // is not a unique constraint. A count of zero means the row moved under us.
      const { count } = await tx.user.updateMany({
        where: { id: userId, role: seenRole },
        data: { role: nextRole },
      })
      if (count === 0) {
        throw new Error("This user's role changed since the page was loaded")
      }
      if (seenRole === "ADMIN" && (await tx.user.count({ where: { role: "ADMIN" } })) === 0) {
        throw new Error("The last admin cannot be demoted")
      }
      const target = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, email: true } })
      await recordAdminAction(tx, { actor: user, action: "role-changed", target, detail: nextRole })
    },
    { isolationLevel: "Serializable" }
  )

  revalidatePath("/admin")
  return { role: nextRole }
}
