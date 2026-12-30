import { headers } from "next/headers"
import type { Prisma } from "@prisma/client"
import { clientIp } from "@/lib/client-ip"

export const ADMIN_ACTIONS = ["role-changed", "newsletter-exported"] as const
export type AdminAction = (typeof ADMIN_ACTIONS)[number]

/**
 * Writes down what an admin did, for the day somebody asks who made that person
 * an admin. Pass the transaction of the change itself when there is one, so
 * neither can happen without the other.
 *
 * Addresses are copied and not linked: the line has to outlive both accounts.
 */
export async function recordAdminAction(
  db: Pick<Prisma.TransactionClient, "adminLog">,
  entry: {
    actor: { id: string; email?: string | null }
    action: AdminAction
    target?: { id: string; email: string }
    detail?: string
  }
) {
  await db.adminLog.create({
    data: {
      action: entry.action,
      actorId: entry.actor.id,
      actorEmail: entry.actor.email ?? "",
      targetId: entry.target?.id,
      targetEmail: entry.target?.email,
      detail: entry.detail,
      ip: clientIp(await headers()),
    },
  })
}
