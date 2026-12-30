<p align="center">
  <img src=".github/openstarterkit.webp" alt="OpenStarterKit" width="100%" />
</p>


<p align="center">
  <strong>An open-source Next.js starter for a micro-SaaS, in English and Traditional Chinese.</strong><br/>
  Sign-in, Stripe payments, an admin panel and emails, already connected.
</p>

<p align="center">
  <sub>A fork of <a href="https://github.com/openstarterkit/nextjs-saas-starter-kit">OpenStarterKit</a> 2.10.0. <a href="#-what-this-fork-changes">What it changes</a></sub>
</p>

<p align="center">
  <a href="./CHANGELOG.md"><img alt="Based on OpenStarterKit 2.10.0" src="https://img.shields.io/badge/based_on-2.10.0-6366f1.svg" /></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg" /></a>
  <a href="https://github.com/haywardtcn/nextjs-saas-starter-kit/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/haywardtcn/nextjs-saas-starter-kit/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <a href="https://github.com/haywardtcn/nextjs-saas-starter-kit/actions/workflows/codeql.yml"><img alt="CodeQL" src="https://github.com/haywardtcn/nextjs-saas-starter-kit/actions/workflows/codeql.yml/badge.svg?branch=main" /></a>
  <img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" />
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js_16-000000?logo=next.js&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_v4-06B6D4?logo=tailwindcss&logoColor=white" />
  <img alt="Better Auth" src="https://img.shields.io/badge/Better_Auth-000000?logo=betterauth&logoColor=white" />
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma_7-2D3748?logo=prisma&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" />
  <img alt="Stripe" src="https://img.shields.io/badge/Stripe-635BFF?logo=stripe&logoColor=white" />
  <img alt="Resend" src="https://img.shields.io/badge/Resend-000000?logo=resend&logoColor=white" />
</p>

<p align="center">
  <a href="https://vercel.com/new/clone?repository-url=https://github.com/haywardtcn/nextjs-saas-starter-kit&env=DATABASE_URL,AUTH_SECRET,NEXT_PUBLIC_APP_URL&envDescription=The%20three%20values%20the%20kit%20needs%20to%20start.%20Sign-in%20providers%2C%20Stripe%20and%20email%20can%20be%20added%20later&envLink=https://github.com/haywardtcn/nextjs-saas-starter-kit/blob/main/.env.example&project-name=nextjs-saas-starter-kit&repository-name=nextjs-saas-starter-kit">
    <img alt="Deploy with Vercel" src="https://vercel.com/button" />
  </a>
</p>

<p align="center">
  <a href="#-what-this-fork-changes">This fork</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-tech-stack">Tech stack</a> ·
  <a href="#-quick-start">Quick start</a> ·
  <a href="./docs/README.md">Docs</a> ·
  <a href="#%EF%B8%8F-deploy">Deploy</a> ·
  <a href="#-project-structure">Structure</a>
</p>

---

## ✨ Why this kit?

- 💳 **Payments are included**: Stripe Checkout, the Customer Portal and signature-verified webhooks, for subscriptions and one-time purchases.
- 🔓 **It is plain Next.js**: the App Router, Server Actions and Prisma behave as their own docs say, on plain PostgreSQL. Host it anywhere and own your data.
- 🧩 **It is a complete SaaS**: sign-in with two-factor authentication, billing, an admin panel with MRR, transactional emails and a landing page.
- 🌍 **It speaks two languages throughout**: English and Traditional Chinese, from the landing page to the dashboard and the emails.
- 📖 **MIT licensed**: use it for anything, commercial included.

---

## 🔀 What this fork changes

Compared with OpenStarterKit 2.10.0:

| Area | Change |
|---|---|
| **Languages** | Traditional Chinese (`zh-HK`) added. The dashboard, the admin panel, the sign-in pages and the emails are translated too, and a customer gets emails in their own language |
| **Sign-up** | With email configured, an address must be confirmed before the first session. Confirming it from another browser removes any password or session set earlier by somebody else |
| **Billing** | A subscription Stripe has marked unpaid no longer gives access; one with a failed payment still being retried does. A payment that matches no plan makes Stripe retry and emails you. Disputes suspend a one-time purchase, and late events cannot overwrite newer ones |
| **Rate limits** | Applied by IP, by email address and by account, with a client IP that a visitor cannot forge |
| **Security** | A Content-Security-Policy with a nonce per request, two-factor authentication required for admins in production, an admin activity log, and encrypted Google and GitHub tokens |
| **Operations** | `npm run db:backup` and `db:restore`, plus CodeQL scanning |
| **Removed** | Demo mode. There are two modes: development and production |

**Not tested yet with live services**: real Stripe payments, Resend delivery, and Google or GitHub sign-in. Try each with a test account before you launch.

---

## 🚀 Features

| | Feature | What you get |
|---|---|---|
| 🔐 | **Authentication** | Better Auth: Google + GitHub OAuth, magic link, email + password with confirmed addresses and reset, account linking, self-hosted two-factor (TOTP) with backup codes, and active session management |
| 💳 | **Payments** | Stripe Checkout, Customer Portal, signature-verified webhooks, subscriptions + one-time payments, free trials, promotion codes, optional Stripe Tax, PDF invoices, refunds and disputes, multiple tiers, usage-based example |
| 🛠️ | **Admin panel** | User management, search + pagination, live MRR metrics, roles, an activity log, and two-factor authentication required in production |
| 📊 | **User dashboard** | Plan status, billing history, profile & settings |
| 📁 | **Projects CRUD** | A ready example resource with ownership checks to build on |
| 📧 | **Transactional email** | Resend-powered welcome, subscription, magic link, password reset and email-change confirmation messages, in the recipient's language |
| 🎨 | **Design system** | Custom Tailwind v4 UI (Button, Card, Badge, Input, Table), brand-neutral by default with one-file or env rebranding |
| 🌗 | **Dark mode** | System-aware theme with no flash of unstyled content |
| 🧱 | **Landing page** | Hero, Features, Pricing and FAQ sections ready to edit |
| ✍️ | **Blog & content** | File-based MDX blog with categories and an RSS feed: write a Markdown file, commit, publish |
| 📚 | **Docs with search** | Markdown guides in groups, Ctrl+K through the docs, the changelog and the blog with no external service, and a Markdown copy of each guide for AI assistants |
| 🔎 | **SEO** | Sitemap, robots, dynamic Open Graph images and Article JSON-LD out of the box |
| 🌍 | **i18n** | English and Traditional Chinese throughout, dashboard and emails included; next-intl with a prefix only for non-default locales, per-key fallback to English, `hreflang`, and docs in English and Italian with a staleness check |
| 📨 | **Waitlist & contact** | Double opt-in newsletter waitlist (admin export, Resend sync) and a spam-protected contact form |
| 🤖 | **AI-ready** | Ships agent instructions for Claude Code, Cursor and Copilot (`AGENTS.md`) so your assistant is productive on day one |
| 🔒 | **Security** | Content-Security-Policy with a nonce per request, rate limits by IP, address and account (in memory by default, two optional variables move them to a shared store), encrypted provider tokens, and database backup and restore commands |
| ✅ | **CI** | GitHub Actions for lint, tests, build, dependency audit, secret scan and CodeQL, with grouped Dependabot updates. An axe-core accessibility audit against WCAG 2.1 AA runs with the end-to-end tests |

---

## 🧰 Tech stack

- **Framework**: [Next.js 16](https://nextjs.org) with the App Router and Turbopack, on [React 19](https://react.dev) with Server Components rendering on the server by default. No compiler layer and no config DSL on top, so routing and Server Actions behave exactly as their own docs say.
- **Language**: [TypeScript](https://www.typescriptlang.org) in strict mode, across the app, the tests and the environment schema. Your own pages and components can be plain JavaScript next to it ([Getting started](docs/getting-started.md#7-your-own-code-in-typescript-or-javascript)).
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com) with dark mode wired through CSS variables, so changing the theme is one file instead of a sweep through components.
- **UI**: [Radix UI](https://www.radix-ui.com) primitives under a design system written for this kit (Button, Card, Badge, Input, Table and the rest). Radix handles the accessible behavior, you own the look, and both live in your codebase with no component library to upgrade around.
- **Icons**: [Lucide](https://lucide.dev), an open source set shipped as React components, so an icon is something you import and not an asset you manage.
- **Notifications**: [Sonner](https://sonner.emilkowal.ski) for toasts, wired to every success and failure the interface reports back, Server Actions included.
- **Auth**: [Better Auth](https://better-auth.com) with Google and GitHub OAuth, magic link, email and password, and two-factor authentication you host yourself. Sessions live in your own database, so there is no auth vendor and no per-user pricing as you grow.
- **Database**: [Prisma 7](https://www.prisma.io) on [PostgreSQL](https://www.postgresql.org). Plain Postgres underneath keeps your data portable, and [Neon](https://neon.tech) has a free managed tier if you would rather not run one yourself.
- **Payments**: [Stripe](https://stripe.com) with Checkout, the Customer Portal and signature-verified webhooks.
- **Emails**: [Resend](https://resend.com) for welcome, subscription, magic link and password reset messages, with the templates in your repository rather than in a dashboard you do not own.
- **Internationalization**: [next-intl](https://next-intl.dev) with plain JSON message files. Public pages carry the language in the address; the dashboard, sign-in pages and emails take it from the visitor's choice and their account.
- **Validation**: [Zod](https://zod.dev) on forms, Server Actions and the environment schema, with the same definitions shared by client and server.
- **Content**: the blog and docs are Markdown files with frontmatter, rendered through [MDX](https://mdxjs.com) with GitHub Flavored Markdown, so publishing a post means adding a file to the repository.
- **Analytics**: [Vercel Analytics](https://vercel.com/analytics), mounted in the root layout and active on Vercel deployments. Delete the component if you would rather collect nothing.
- **Tests**: [Vitest](https://vitest.dev) on the pure logic, the health endpoint and the Stripe webhook, and [Playwright](https://playwright.dev) end to end on signup, sign-in, checkout, two-factor, languages and accessibility.
- **CI**: [GitHub Actions](https://github.com/features/actions) running lint, tests, build, `npm audit`, a secret scan and CodeQL on pull requests and on `main`.

### Routes

```
/                    → Landing page (Hero, Features, Pricing, FAQ)
/pricing             → Dedicated pricing page
/zh-HK               → The same public pages in Traditional Chinese (/zh-HK/pricing, …)
/login               → Sign in (OAuth, magic link, email + password)
/signup              → Create an account
/forgot-password     → Password reset request (+ /reset-password)
/2fa                 → Second factor, when the account has one
/dashboard           → User overview + plan status
/dashboard/projects  → Example resource with ownership checks
/dashboard/billing   → Subscription management + invoice history
/dashboard/settings  → Profile, sign-in methods, password, two-factor & active sessions
/admin               → Admin panel (ADMIN role, and two-factor in production)
/admin/users         → Users: search, pagination, promote to admin
/admin/waitlist      → Newsletter signups and the CSV export
/admin/log           → Role changes and exports: who, when, from which IP
```

`/dashboard`, `/admin` and the sign-in pages have the same address in every language.

---

## ⚡ Quick start

<p align="center">
  <img src="public/media/quick-setup.webp" alt="A terminal runs git clone, npm install and npm run dev, then the app opens at localhost:3000" width="100%" />
</p>

> 📚 Prefer step-by-step guides? The full documentation is in [docs/](./docs/README.md). The same guides at openstarterkit.dev describe the original kit, without the changes in this fork.

**You need:** Node 24 or newer, git, and a PostgreSQL database ([Neon](https://neon.tech) has a free tier).

### 1. Clone and install

```bash
git clone https://github.com/haywardtcn/nextjs-saas-starter-kit.git
cd nextjs-saas-starter-kit
npm install
```

### 2. Start it

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). There is no database yet, so the page lists the steps left and marks the one you are on. It appears in development only, until the database is ready.

### 3. Create a database, then fill `.env.local`

Create a PostgreSQL database and copy the connection string it gives you. On Neon that is the pooled one, and it ends with `?sslmode=require`: change that to `?sslmode=verify-full`, the stricter mode, or Node prints an SSL warning at every start.

```bash
cp .env.example .env.local      # Command Prompt on Windows: copy .env.example .env.local
```

Two values are enough for the first run:

```bash title=".env.local"
DATABASE_URL="postgresql://..."   # the connection string from your database
AUTH_SECRET="..."                 # any random value; generate one with the command below
```

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Paste what it prints between the quotes of `AUTH_SECRET`.

Leave `DIRECT_URL` as it is: the kit does not read it, and it ships in the example only because some hosts set it for you.

Everything else (sign-in providers, Stripe, email) can wait: each feature turns on when its variables are set, and stays quietly off when they are not. Every variable is listed with its comment in [.env.example](.env.example) and explained in [Configuration](./docs/configuration.md).

### 4. Create the tables

```bash
npx prisma migrate deploy   # applies the committed migrations
npx prisma db seed          # six example plans, one inactive (edit prisma/seed.ts later)
```

Both read `.env.local`, the same file the app reads.

### 5. Sign in

Restart `npm run dev` and open the site again. Click **Sign in**: in development the login page has a **Dev Login (Admin)** button, which needs no OAuth app and lands you in the dashboard as an admin. 🎉

**Next:** sign-in providers, Stripe and email each have their setup in [Configuration](./docs/configuration.md), and the same five steps with more detail are in [Getting started](./docs/getting-started.md).

### 6. Make it yours

Your name and logo live in **two files**. Swap them and the whole app follows:

```
src/config/site.ts        # name, contact email, links
src/components/logo.tsx   # logo mark + wordmark
```

Then rewrite the landing copy, tagline and description in `src/locales/`, and the `/privacy`, `/terms` and `/cookies` placeholders, and it's your product. Details in [Make it yours](#-make-it-yours).

---

## ☁️ Deploy

Click the **Deploy with Vercel** button at the top, or:

```bash
npm i -g vercel
vercel
```

Vercel's free Hobby plan is for non-commercial use: if you sell with the app, budget for Vercel Pro or deploy on any Node.js host ([Deployment](./docs/deployment.md)).

Then, before you open it to customers:

1. **Set the environment variables** in the Vercel dashboard, each explained in [Configuration](./docs/configuration.md).
2. **Apply the migrations** with `npm run db:migrate` against the production database. Builds do not run them. `npm run check:deploy`, before and after, says whether anything is missing.
3. **Create the Stripe webhook** for `https://yourdomain.com/api/webhooks/stripe` with [the events the kit reads](./docs/stripe-webhooks.md#webhook-events), including `charge.dispute.created` and `charge.dispute.closed`.
4. **Set `ALERT_EMAIL`**, where the app writes when a payment or a dispute needs you.
5. **Check `TRUSTED_PROXY_COUNT`** if you are not on Vercel or behind exactly one proxy, or the limits per IP can be dodged ([Rate limiting](./docs/rate-limiting.md#behind-a-proxy)).
6. **Consider Upstash Redis** on serverless: without it, each instance counts the rate limits on its own.
7. **Make a backup and restore it once** ([Backups](./docs/backups.md)). Keep `AUTH_SECRET` safe too: two-factor secrets are encrypted with it.

### Make yourself Admin

After signing in for the first time, run:

```bash
npx prisma studio
```

Find your user in the `User` table and set `role` to `ADMIN`. The Admin Panel shortcut appears in your dashboard within a minute.

In production the panel also asks for two-factor authentication: turn it on in Settings first. It needs a password on the account, so set one there if you signed up with Google or GitHub.

---

## 🎨 Make it yours

The kit ships **brand-neutral**: a placeholder name and a black + grayscale theme, a blank canvas you make yours. Everything (metadata, navbar, footer, emails, legal pages, Open Graph images) reads from a single source, so you can rebrand two ways:

- **From code**: `src/config/site.ts` (name, links), `site` in each file of `src/locales/` (tagline and description, one per language), `src/components/logo.tsx` (the logo mark), and the color tokens in `src/app/globals.css`.
- **From env**: set the `NEXT_PUBLIC_BRAND_*` variables (name, tagline, logo accent, colors) and the app rebrands with no code changes. A tagline or description set this way is used in every language. The gradient, glow and Open Graph images follow your accent automatically. See [Configuration](./docs/branding-and-seo.md#branding--theming).

Change those, replace the landing copy, and the kit is fully yours. The only intentional exception is the optional ["Built with" badge](#%EF%B8%8F-attribution--the-badge), which credits the kit itself. The **code is MIT**: use it for anything, no strings attached.

---

## 📁 Project structure

```
src/
├── app/
│   ├── [locale]/
│   │   ├── (public)/      # Landing, pricing, blog, changelog, legal (no auth required)
│   │   └── (docs)/        # The docs, rendered from docs/*.md
│   ├── (auth)/            # Login, signup, magic link, password reset & second factor
│   ├── (dashboard)/       # Protected user area
│   ├── (admin)/           # Admin panel (ADMIN role)
│   ├── actions/           # Server actions: account, admin, auth, contact, language,
│   │                      #   onboarding, profile, projects, sessions, two-factor
│   ├── api/               # API routes (auth, checkout, billing, webhooks, newsletter, admin, health)
│   └── og/                # Share images served at their own address
├── components/
│   ├── ui/                # Design system (Button, Card, Badge, Input, Table)
│   ├── landing/           # Landing page sections
│   ├── billing/           # Stripe billing components
│   ├── dashboard/         # Dashboard-specific components
│   ├── settings/          # Two-factor card, active sessions, sign-in methods
│   ├── language/          # Language menu, and links that keep the language
│   ├── docs/ · blog/ · changelog/ · search/   # The public content and its search
│   └── admin/             # Admin components
├── i18n/                  # Locales, routing and the reader's language (next-intl)
├── locales/               # Message files (en.json, zh-HK.json; it.json for the docs)
├── lib/
│   ├── prisma.ts          # Prisma client (Prisma 7 + adapter)
│   ├── stripe.ts          # Stripe client (lazy proxy)
│   ├── email.ts           # Resend email helpers
│   ├── auth/              # getCurrentUser() and requireUser(): read the session here
│   ├── rate-limit.ts      # Rate limiter, in memory or shared
│   ├── csp.ts             # Content-Security-Policy
│   ├── env.ts             # Environment check at boot
│   └── utils.ts           # cn() utility
├── auth.ts                # Better Auth configuration
└── proxy.ts               # Route guards, locale handling and the security policy
prisma/
├── schema.prisma          # User, Account, Session, TwoFactor, Verification, Plan,
│                          #   Subscription, Purchase, Project, NewsletterSubscriber,
│                          #   AdminLog
├── migrations/
└── seed.ts                # Seeds example plans (replace with your own)
```

### Everyday commands

```bash
npm run typecheck     # TypeScript errors, without waiting for a build
npm run db:migrate    # apply the migrations in the repository to your database
npm run db:generate   # regenerate the Prisma client after a schema change
npm run db:studio     # browse and edit your data
npm run db:backup     # copy the database to backups/ (needs the PostgreSQL client tools)
npm run db:restore    # restore a copy into an empty database
```

`db:migrate` runs `prisma migrate deploy`: it applies the migrations that are there and never resets the database. To write a new one after changing `prisma/schema.prisma`, run `npx prisma migrate dev` against a development database.

---

## 🧪 Tests

```bash
npm test              # run once
npm run test:watch    # re-run on change
npm run test:coverage # with a coverage report
```

Vitest covers the pure logic in `src/lib` (billing rules, rate limits, account linking, sessions, the security policy, the Markdown parsers, the environment check), the server actions and API routes that carry the most risk, and the message files. The Stripe webhook is tested with **real signatures** generated by Stripe's own SDK, so a forged request is proven never to reach the database. A translation that misses a message or loses a placeholder fails the run.

### End-to-end

```bash
npx playwright install chromium   # once, about 115 MB
npm run test:e2e
```

Playwright on the flows that cost something when they break:

- **Signing up and signing in**: account created, session issued, dashboard reached, duplicate email refused.
- **Starting a checkout**: billing page reachable, anonymous requests bounced, handoff to Stripe returns a real Stripe URL.
- **The whole two-factor chain**: enable it, sign out, sign back in with a code, then with a backup code. The test computes the TOTP itself, so it runs with nobody in front of it.
- **Languages**: Chinese chosen on the home page is kept through sign-up to the dashboard, and remembered by the account.
- **Settings with an old session**: the page still works, and a device can be signed out.
- **The dashboard's navigation at three widths**: the full-screen menu on a phone, the sidebar with its icons only from 640px, open from 700px.
- **The site search**: opened, moved through and closed from the keyboard.
- **Accessibility**: axe-core against WCAG 2.1 AA on the public pages, an error state and the signed-in pages, each measured at its full height so contrast below the first screen is judged too, failing on serious and critical findings.

Deliberately not part of `npm test` or CI: these need a database and a browser binary, and a clone should not have to install either to run the unit suite. Chromium only, because three engines mean three downloads and three times the flakes.

Nothing here sends email or takes a payment. The test server runs with the Resend key blanked, so registering signs the user straight in instead of mailing a confirmation link, and the checkout test stops at the handoff rather than driving Stripe's hosted page. Accounts created by the run are deleted afterwards.

Coverage of `src/lib`, excluding the thin wrappers around Prisma, Stripe and Resend:

| | |
|---|---|
| Lines | **94%** |
| Statements | **93%** |
| Functions | **94%** |
| Branches | **86%** |

Run `npm run test:coverage` for the current numbers.

Your environment is validated at boot (`src/instrumentation.ts`): a configuration that is half done, such as a Stripe key with no webhook secret, stops the server with an explanatory message instead of failing at the first payment.

### Release smoke

```bash
npm run smoke -- https://your-app.com
npm run smoke -- https://your-app.com --expect-version 2.10.0
```

Checks a running deployment from the outside: `/api/health` (including whether the database has every migration the build ships), home, blog index, feed, a real post, the SEO surfaces, and two routing guards (an unknown path is a 404, `/dashboard` redirects to sign in). With `--expect-version` it also compares the version the site reports with the one you are releasing, which is how you catch a deploy that succeeded while still serving the previous build.

Every request is a GET, so it is safe to run against production. The flows that write something (contact form, waitlist) send real email and stay on the manual checklist.

### Dependency updates

Dependabot is configured in `.github/dependabot.yml` and runs **weekly**, on Monday.

Patch and minor bumps are **grouped by area** (Next, React, Prisma, UI, everything else) so they arrive as a handful of pull requests instead of a dozen. Major bumps come one at a time, because those are the ones worth reading. Majors of `next`, `react` and `react-dom` are excluded on purpose: those are release work, planned on the roadmap, not maintenance to merge on a Monday morning.

GitHub Actions versions are checked monthly.

CI runs lint, unit tests, the build and `npm audit --omit=dev --audit-level=high` on every push and pull request to `main`, and CodeQL scans the code for vulnerabilities. The audit step is a gate, not a report: a high advisory in a runtime dependency stops the pipeline.

A separate job runs [gitleaks](https://github.com/gitleaks/gitleaks) (MIT) on the files and on every commit the push or pull request adds, so an API key that slipped into a commit fails the build even if a later commit deleted it. The log shows the file and the line, never the key. A value that only looks like a key, such as a placeholder in a test, is allowed on its own line with a `gitleaks:allow` comment. The `.gitignore` also leaves out the machine-local files of common AI coding assistants, which can store the commands you approved, keys included.

---

## 🧠 Tech decisions

**Why Prisma 7?** New WASM engine requires a driver adapter; we use `@prisma/adapter-pg`. See `src/lib/prisma.ts`.

**Why Stripe lazy proxy?** `new Stripe("")` throws at module load time. The proxy defers instantiation to first request. See `src/lib/stripe.ts`.

**Why Better Auth?** Auth.js is now part of Better Auth, and its own README points new projects at it. Sessions are rows in your database, so revoking one is deleting it, and the plugin system covers what a starter needs without a vendor.

**Why are pages rendered on every request?** The security policy puts a new random value in each page, which a page built once cannot carry. See [Security](./docs/security.md).

**Why no language in the dashboard's address?** The route guards match on how the address starts, and an email sent by a webhook has no address to read. The language is saved in a cookie and on the account instead. See [Languages](./docs/i18n.md).

**Why Tailwind v4?** Native CSS variables, no config file needed, `@custom-variant` for dark mode.

---

## 🏷️ Attribution & the badge

The kit ships with a small **"Built with OpenStarterKit"** badge in the app footer. It's on by default and credits the original project.

**Want to remove it?** You're completely free to. Just set:

```bash
NEXT_PUBLIC_REMOVE_BRANDING="true"
```

To thank the authors of the original kit: ☕ [buy them a coffee](https://buymeacoffee.com/openstarterkit).

---

## 🗺️ Updates

This fork is a template, not a maintained product: take a copy and make it yours. Fixes may land on `main`, without a schedule or numbered releases.

[CHANGELOG.md](./CHANGELOG.md) and [ROADMAP.md](./ROADMAP.md) come from the original kit and describe it up to 2.10.0. To bring in its later versions, add it as a remote and read [Upgrading](./docs/upgrading.md) first. Expect conflicts in the areas [this fork changes](#-what-this-fork-changes):

```bash
git remote add upstream https://github.com/openstarterkit/nextjs-saas-starter-kit.git
git fetch upstream
git merge upstream/main
```

---

## 🌍 Languages

| | English | Traditional Chinese (`zh-HK`) | Italian |
|---|---|---|---|
| Public pages, sign-in, dashboard, admin | ✅ | ✅ | - |
| Emails to customers | ✅ | ✅ | - |
| Documentation | ✅ | - | ✅ |

A visitor picks a language from the menu in the navbar, on the sign-in pages or in the dashboard. The choice is kept in a cookie and on their account, so emails and new devices follow it.

**What stays in English**: the placeholder legal pages, the text of the blog, the changelog and the guides, and the plan names and features, which come from your database. A page shown in English to a Chinese reader says so at the top.

To add a language, copy `src/locales/en.json`, translate the values and list the language in `src/i18n/routing.ts`. The files are plain JSON, with no translation service or account required. [docs/i18n.md](./docs/i18n.md) has the steps, and how to ship in one language only.

---

## 🔒 Security

Found a vulnerability that is also in the original kit? Please don't open a public issue: report it privately through [its security policy](https://github.com/openstarterkit/nextjs-saas-starter-kit/security/policy).

Once this is your app, write your own policy: add a `SECURITY.md` to your repository, or one in a `.github` repository if you keep several projects under an organisation.

[Security](./docs/security.md) explains what the kit protects by itself, and which changes of yours can undo it.

**On dependencies**, Dependabot opens updates weekly and CI fails on a high advisory in a runtime dependency. What can still show up in `npm audit` are advisories inside Next.js's own dependency tree: those clear when Next ships a release, not when you run `npm audit fix`, and the "fix" npm suggests for them is a downgrade to an ancient major that you do not want. Run `npm audit` and read what it points at before assuming your clone is exposed.

## 🎨 Content & assets

The demo blog posts, the docs and the placeholder marketing copy that ship with this kit were produced with the help of AI tools. They are placeholders: replace them with your own before you launch.

The blog covers in `content/blog/covers/` are hand written SVG. They carry two color placeholders that the kit fills in with your brand, so you can keep the artwork and change the palette without redrawing anything. See [docs/blog.md](./docs/blog.md) for how they work, and for one thing worth knowing before you swap them for generated images.

The logo mark is a [lucide](https://lucide.dev) icon (ISC licence) rendered as code next to your product name, so there is no image file to swap. Your app ships the `Hexagon` as a placeholder: change it in `src/components/logo.tsx`, and change `src/app/icon.tsx` in the same pass, because the favicon is generated as the miniature of that same mark.

## 📄 License

[MIT](./LICENSE), free for personal and commercial use.

---

<p align="center">
  Based on <a href="https://openstarterkit.dev">OpenStarterKit</a>, by its authors and contributors.
</p>
