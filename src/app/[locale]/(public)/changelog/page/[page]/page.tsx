import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ChangelogIndex } from "@/components/changelog/changelog-index"
import { getChangelog, releasePages } from "@/lib/changelog"
import { siteConfig } from "@/config/site"
import { pageMetadata } from "@/lib/metadata"

// Pages two and up. Page 1 lives at the bare /changelog, so the same list never
// answers at two addresses, and any other number is a 404.
export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page } = await params
  return pageMetadata({
    title: `Changelog, page ${page} | ${siteConfig.name}`,
    description: `Every ${siteConfig.name} release: new features, changes and fixes.`,
    path: `/changelog/page/${page}`,
  })
}

export default async function ChangelogPagedPage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params
  const n = Number(page)
  const { totalPages } = releasePages(getChangelog().releases, 1)
  if (!Number.isInteger(n) || n < 2 || n > totalPages) notFound()

  return <ChangelogIndex page={n} />
}
