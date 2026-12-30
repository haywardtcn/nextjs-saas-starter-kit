export type AdminAccess = "none" | "second-factor" | "full"

/**
 * Who gets into the admin panel. The role alone is not enough in production: an
 * admin sees every account and can make other admins, so a stolen password must
 * not be all it takes.
 *
 * Development is exempt because the one-click sign-in there has no password to
 * add a second factor to. It does not exist in a production build.
 */
export function adminAccess(
  user: { role: string; twoFactorEnabled: boolean } | null,
  production = process.env.NODE_ENV === "production"
): AdminAccess {
  if (user?.role !== "ADMIN") return "none"
  return user.twoFactorEnabled || !production ? "full" : "second-factor"
}
