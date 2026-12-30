import { requireAdmin } from "@/lib/auth/admin"
import { ADMIN_ACTIONS } from "@/lib/admin-log"
import { getFormatter, getTranslations } from "next-intl/server"
import { prisma } from "@/lib/prisma"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { Pagination } from "@/components/ui/pagination"

const ITEMS_PER_PAGE = 20

/** What admins did, newest first (src/lib/admin-log.ts). Read only: no button edits it. */
export default async function AdminLogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  await requireAdmin()
  const t = await getTranslations("admin")
  const format = await getFormatter()

  // Same guard as the users page: a non-numeric ?page falls back to page 1.
  const parsedPage = Number.parseInt((await searchParams).page ?? "1", 10)
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1

  const [total, entries] = await Promise.all([
    prisma.adminLog.count(),
    prisma.adminLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * ITEMS_PER_PAGE,
      take: ITEMS_PER_PAGE,
    }),
  ])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("logTitle")}</h1>
        <p className="mt-1 text-muted-foreground">{t("logSubtitle")}</p>
      </div>

      <Card>
        <CardHeader>
          <CardDescription>{t("logCount", { count: total })}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {entries.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground break-words">
                    {/* An action written by a later version shows its code. */}
                    {(ADMIN_ACTIONS as readonly string[]).includes(entry.action)
                      ? t(`logActions.${entry.action}`, { target: entry.targetEmail ?? "", detail: entry.detail ?? "" })
                      : entry.action}
                  </p>
                  <p className="text-xs text-muted-foreground break-words">
                    {entry.ip ? t("logByFrom", { actor: entry.actorEmail, ip: entry.ip }) : t("logBy", { actor: entry.actorEmail })}
                  </p>
                </div>
                <time dateTime={entry.createdAt.toISOString()} className="shrink-0 text-xs text-muted-foreground">
                  {format.dateTime(entry.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                </time>
              </li>
            ))}
          </ul>
          <Pagination
            className="mt-6"
            page={page}
            totalPages={Math.ceil(total / ITEMS_PER_PAGE)}
            href={(n) => `/admin/log?page=${n}`}
            labels={{
              previous: t("previous"),
              next: t("next"),
              navigation: t("logPagination"),
              page: t("pageNumber"),
            }}
          />
        </CardContent>
      </Card>
    </div>
  )
}
