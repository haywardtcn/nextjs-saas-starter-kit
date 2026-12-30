#!/usr/bin/env node
/**
 * Copies the database to a file, and proves that the file can be restored.
 *
 *   npm run db:backup                         writes backups/<database>-<time>.dump
 *   RESTORE_DATABASE_URL="postgresql://..." npm run db:restore -- <file>
 *
 * Restoring never reads DATABASE_URL, and refuses a database that already has
 * tables: a restore typed in a hurry must not be able to land on production.
 *
 * Both need the PostgreSQL client tools (pg_dump, pg_restore), at least as
 * recent as the server. See docs/backups.md.
 */

import { spawnSync } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import pg from "pg"

/**
 * The connection as libpq variables. Never as an argument: anybody on the
 * machine can read the arguments of a running program, password included.
 */
export function libpqEnv(connectionString) {
  const url = new URL(connectionString)
  const sslmode = url.searchParams.get("sslmode")
  return {
    PGHOST: url.hostname.replace(/^\[|\]$/g, ""),
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    ...(sslmode && { PGSSLMODE: sslmode }),
  }
}

/** `backups/app-2026-01-31T09-05-00Z.dump`: sorts by date, and no colons for Windows. */
export function backupPath(database, now = new Date()) {
  const time = now.toISOString().replace(/\.\d+Z$/, "Z").replaceAll(":", "-")
  return path.join("backups", `${database.replace(/[^\w-]/g, "_")}-${time}.dump`)
}

/** Neon and Supabase poolers do not support what pg_dump needs. */
export function isPooled(connectionString) {
  const url = new URL(connectionString)
  return /-pooler\.|\.pooler\./.test(url.hostname) || url.searchParams.get("pgbouncer") === "true"
}

function fail(message) {
  console.error(message)
  process.exit(1)
}

function run(command, args, env) {
  const { error, status } = spawnSync(command, args, { env: { ...process.env, ...env }, stdio: "inherit" })
  if (error?.code === "ENOENT") fail(`${command} is not installed. It comes with the PostgreSQL client tools: see docs/backups.md.`)
  return status === 0
}

function backup() {
  const source = process.env.DATABASE_URL
  if (!source) fail("DATABASE_URL is not set.")
  if (isPooled(source)) fail("DATABASE_URL goes through a pooler. Use the direct connection string: on Neon, the host without -pooler.")

  const env = libpqEnv(source)
  console.log(`Backing up ${env.PGHOST} / ${env.PGDATABASE}`)
  const file = backupPath(env.PGDATABASE)
  mkdirSync("backups", { recursive: true, mode: 0o700 })
  // Under another name until it is whole, so a half-written file never looks
  // like a backup.
  const partial = `${file}.partial`
  if (!run("pg_dump", ["--format=custom", "--no-owner", "--no-privileges", `--file=${partial}`], env)) {
    rmSync(partial, { force: true })
    fail("The backup failed. Nothing was kept.")
  }
  chmodSync(partial, 0o600)
  renameSync(partial, file)
  console.log(`Written: ${file} (${Math.ceil(statSync(file).size / 1024)} kB)`)
}

async function restore(file) {
  const target = process.env.RESTORE_DATABASE_URL
  if (!file || !existsSync(file)) fail("Name the backup to restore: npm run db:restore -- backups/<file>.dump")
  if (!target) fail("RESTORE_DATABASE_URL is not set. Point it at a new, empty database, never at the one in use.")

  const env = libpqEnv(target)
  console.log(`Restoring into ${env.PGHOST} / ${env.PGDATABASE}`)
  const client = new pg.Client({ connectionString: target })
  await client.connect()
  try {
    const tables = async () =>
      (await client.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1")).rows.map((r) => r.tablename)
    if ((await tables()).length > 0) throw new Error("That database already has tables. Restore into an empty one.")

    const args = ["--no-owner", "--no-privileges", "--exit-on-error", "--single-transaction", `--dbname=${env.PGDATABASE}`, file]
    if (!run("pg_restore", args, env)) throw new Error("The restore failed, and nothing was written.")

    const restored = await tables()
    for (const table of restored) {
      const { rows } = await client.query(`SELECT count(*)::int AS n FROM public.${client.escapeIdentifier(table)}`)
      console.log(`  ${table}: ${rows[0].n}`)
    }
    console.log(`Restored: ${restored.length} tables. Compare the numbers with what you expect.`)
  } finally {
    await client.end()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, file] = process.argv.slice(2)
  if (command === "restore") await restore(file).catch((error) => fail(error.message))
  else backup()
}
