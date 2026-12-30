import { describe, expect, it } from "vitest"
import { backupPath, isPooled, libpqEnv } from "./backup.mjs"

describe("libpqEnv", () => {
  it("splits the address, decoding the password and dropping Prisma's own parameters", () => {
    expect(libpqEnv("postgresql://app:p%40ss@db.example.com/shop?schema=public&sslmode=require")).toEqual({
      PGHOST: "db.example.com",
      PGPORT: "5432",
      PGUSER: "app",
      PGPASSWORD: "p@ss",
      PGDATABASE: "shop",
      PGSSLMODE: "require",
    })
  })
})

describe("backupPath", () => {
  it("sorts by date and holds no character a file system refuses", () => {
    expect(backupPath("my app", new Date("2026-01-31T09:05:00.123Z"))).toMatch(/my_app-2026-01-31T09-05-00Z\.dump$/)
  })
})

describe("isPooled", () => {
  it("recognises the connections pg_dump cannot use", () => {
    expect(isPooled("postgresql://u:p@ep-x-pooler.eu.aws.neon.tech/db")).toBe(true)
    expect(isPooled("postgresql://u:p@aws-0-eu.pooler.supabase.com:6543/db")).toBe(true)
    expect(isPooled("postgresql://u:p@ep-x.eu.aws.neon.tech/db")).toBe(false)
  })
})
