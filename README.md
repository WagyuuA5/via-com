# V-com.id

Corporate IT equipment rental (B2B RFQ), direct hardware sales, self-delivery scheduling, device repair ticketing, serial-number warranty verification, and an MFA-protected admin operations console for Indonesia.

Bilingual storefront (Indonesian default `/`, English `/en`) with an Indonesian-only admin panel (`/admin`).

## Architecture Overview

```mermaid
flowchart LR
  User["Customer Browser (ID / EN)"] --> Next["Next.js 15 App Router (Vercel sin1)"]
  Admin["Admin Browser (MFA aal2)"] --> Next
  Next -->|"Anon / User JWT + RLS"| Supa["Supabase PostgreSQL + Auth + Storage"]
  Supa -->|"DB Triggers -> email_outbox"| Cron["pg_cron + pg_net (1 min)"]
  Cron -->|"x-cron-secret (Vault)"| EdgeMail["Edge Function: send-emails"]
  EdgeMail --> Resend["Resend Transactional API"]
  Next -->|"Admin JWT (aal2)"| EdgeAuth["Edge Function: admin-user-actions"]
  EdgeAuth --> Supa
```

## Key Features

### Customer Storefront (ID & EN)
- **Catalog & Detail Pages**: Separate corporate rental (`/sewa`) and purchase (`/beli`) catalogs with category/brand/price/availability filters, sorting, and ISR detail pages.
- **Corporate Rental RFQ (`/penawaran`)**: Multi-item quotation request, admin quotation review, PDF/print quotation view, and accept/reject workflow.
- **Shopping Cart & Checkout (`/keranjang`, `/checkout`)**: Server-validated order creation (`create_order` RPC), atomic stock deduction, bank transfer instructions, and private payment proof upload.
- **Self-Delivery Scheduling (`/pengantaran`)**: Zone-based coverage check, delivery date/window booking, and interactive Leaflet coverage map.
- **Service Ticketing (`/servis`)**: Authenticated repair/maintenance ticket submission, private photo attachments, cost estimate approval, and ticket timeline.
- **Warranty Lookup (`/garansi`)**: Public serial-number lookup protected by Turnstile and server-side hashed IP rate limiting, returning non-PII status only.
- **Customer Account (`/akun`)**: Profile, addresses, orders, RFQs, service tickets, warranties, and UU PDP data export/deletion requests.
- **Content & SEO**: Sanitized Markdown blog (`/blog`), legal pages, dynamic `sitemap.xml`, `robots.txt`, and structured JSON-LD metadata.

### Admin Console (`/admin`, Indonesian)
- **Defense-in-Depth Auth**: Middleware + server-side `requireAdmin()` across all 33 admin route files and 42 Server Actions, enforced by database `is_admin()` with `aal2` MFA verification.
- **Operations Modules**: Dashboard, Categories, Products & Stock Ledger, RFQ & Quotation Print, Orders & Payment Verification & Surat Jalan, Delivery Zones & Schedule Print, Service Tickets & Receipt Print, Warranties, Contact Messages, UU PDP Privacy & Auth Anonymization, Blog CMS, Users & Roles, Reports (CSV export), Email Outbox, Orphan File Cleanup, Pre-Launch Checklist, Audit Log, and MFA Settings.

## Tech Stack

- **Framework**: Next.js 15 (`next@15.5.29`, App Router, React 19, TypeScript 5.8)
- **Styling & UI**: Tailwind CSS v4, Radix UI primitives, Lucide icons, Leaflet
- **Internationalization**: `next-intl` v4 (`id` default without prefix, `en` prefixed `/en`)
- **Backend & Database**: Supabase (PostgreSQL 17, Auth with TOTP MFA, Row Level Security, Storage, Edge Functions in Deno)
- **Validation & Sanitization**: Zod v4, React Hook Form, `react-markdown` + `rehype-sanitize`
- **Testing & Quality**: Vitest, Playwright, `@axe-core/playwright`, `plpgsql_check`, ESLint 9, Prettier

## Getting Started

### Prerequisites
- Node.js `>= 22.0.0 < 25.0.0`
- npm 10+
- A Supabase project with migrations applied (`supabase/migrations/0001` through `0031`)

### Local Setup

```bash
git clone <repository-url>
cd V-com.id
npm ci
cp .env.example .env.local
# Fill in values in .env.local (never commit .env.local)
npm run dev
```

### Environment Variables

| Variable | Scope | Required in Prod | Description |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public | Yes | Canonical site origin (e.g. `https://v-com.id`) |
| `NEXT_PUBLIC_APP_URL` | Public | Optional | Fallback app URL |
| `NEXT_PUBLIC_APP_NAME` | Public | Optional | Brand display name (`V-com`) |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Public | Optional | Business WhatsApp number (international format without `+`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Yes | Supabase publishable/anon key |
| `WARRANTY_HASH_SALT` | Server only | Yes | Secret salt (`>= 32` chars) for IP rate-limit hashing |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public | Yes | Cloudflare Turnstile site key |
| `TURNSTILE_SECRET_KEY` | Server only | Yes | Cloudflare Turnstile secret key |

> **Security Rule**: `SUPABASE_SERVICE_ROLE_KEY` is never used in Next.js application code, `.env.local`, Vercel, or GitHub Actions. Privileged operations run exclusively inside isolated Supabase Edge Functions (`send-emails`, `admin-user-actions`) and audited `SECURITY DEFINER` PostgreSQL RPCs.

## Available Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint + static admin guard audit (`check:admin`) |
| `npm run type-check` | Run TypeScript compiler check (`tsc --noEmit`) |
| `npm test` | Run Vitest unit test suite |
| `npm run test:e2e:public` | Run read-only public & accessibility Playwright suite |
| `npm run test:e2e` | Run full Playwright E2E suite (requires `E2E_ALLOW_WRITES=1` + `.env.test.local`) |
| `npm run db:test` | Run rollback-safe PostgreSQL RLS/RPC suite (`01`..`14`, requires `DATABASE_URL`) |
| `npm run i18n:check` | Verify ID/EN message key parity |
| `npm run scan:secrets` | Scan tracked files for leaked credentials or forbidden key references |
| `npm run check:prelaunch` | Audit placeholders and required production environment variables |
| `npm run check:deployed -- <url>` | Run read-only security, SEO, and `/api/health` checks against a deployed URL |
| `npm run email:preview` | Render sample HTML/text transactional emails locally into `.email-preview/` |

## Security

- Strict Content Security Policy (no `unsafe-eval`, `frame-ancestors 'none'`), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- Row Level Security enabled on every table in `public`; storage buckets separated into public (`product-images`, `blog-images`) and private signed-URL (`payment-proofs`, `service-photos`).
- All admin routes and Server Actions enforce `requireAdmin()` on the server, verified by automated AST/static guard checks (`scripts/check-admin-guards.mjs`).
- See [SECURITY.md](SECURITY.md) and [docs/SECURITY.md](docs/SECURITY.md) for full details and vulnerability reporting.

## Documentation

- [Indonesian Overview](README.id.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema & Migrations](docs/DATABASE.md)
- [Admin Guide (Indonesian)](docs/ADMIN_GUIDE.md)
- [Operations, Email, Backup & Monitoring](docs/OPERATIONS.md)
- [Go-Live Launch Runbook](docs/LAUNCH.md)
- [Pre-Launch Checklist](docs/PRELAUNCH_CHECKLIST.md)
- [Testing Guide](docs/TESTING.md)
- [Final Audit Report](docs/FINAL_AUDIT.md)
- [Merge & Release Plan](docs/MERGE_PLAN.md)
- [Changelog](docs/CHANGELOG.md)
- [Contributing](CONTRIBUTING.md)

## Screenshots

Screenshots of the production storefront and admin console will be added here after initial production deployment (`PLACEHOLDER_SCREENSHOTS`).

## License

Copyright (c) 2026 V-com.id. All rights reserved. (Temporary proprietary license prior to public release decision.)
