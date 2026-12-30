# Backups

A backup you have never restored is a hope. This guide covers both halves: making the copy, and proving that it works.

## What your provider already does

Neon, Supabase and most managed databases keep a history you can go back to, for a period that depends on your plan. Look up that period now, not on the day you need it. It covers a bad migration or a wrong `DELETE`.

It does not cover losing the account itself: a closed account, a stolen login, a deleted project. For that you need a copy somewhere else.

## Make a copy

You need the PostgreSQL client tools, at least as recent as your server: `brew install libpq` on a Mac, `apt install postgresql-client` on Debian or Ubuntu.

```bash
DATABASE_URL="postgresql://..." npm run db:backup
```

Use the direct connection string, which on Neon is the host without `-pooler`. The file goes in `backups/`, which git ignores. **It holds every account of your users**: keep it encrypted, away from the repository, and delete the old ones.

Once a week is a sensible start, and always before a migration that changes or removes something.

## Prove that it restores

Create a new, empty database (on Neon, a new database in the same project), then:

```bash
RESTORE_DATABASE_URL="postgresql://.../restore_test" npm run db:restore -- backups/<file>.dump
```

It prints how many rows each table has. Compare them with production, then delete the test database. The command never reads `DATABASE_URL` and refuses a database that already has tables, so it cannot overwrite the one in use.

Do it once now, and again every few months.

## The other half is `AUTH_SECRET`

Two-factor secrets, backup codes and the tokens from Google and GitHub are encrypted with it. **Restored without the same `AUTH_SECRET`, nobody with two-factor authentication can sign in.** Keep it in a password manager, not next to the backup.

## If you need it for real

1. Restore into a new database, as above, and check the numbers.
2. Point `DATABASE_URL` at it and redeploy.
3. In Stripe, resend the webhook events since the time of the backup (Developers → Webhooks): payments made after the copy are not in it.
