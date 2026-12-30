import { redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

/**
 * Where the link in the verification email lands, already signed in.
 *
 * Usually the dashboard. An account left without a password (the link was
 * opened in another browser than the sign-up, src/lib/signup-proof.ts) goes to
 * Settings instead, next to the form that sets one and with the reason.
 */
export async function GET() {
  const user = await getCurrentUser()
  // The link expired, or was already used by a browser that is signed out.
  if (!user) redirect("/login?error=Verification")

  const signInMethods = await prisma.account.count({ where: { userId: user.id } })
  redirect(signInMethods > 0 ? "/dashboard" : "/dashboard/settings?ok=set-password")
}
