# Changelog (`docs/CHANGELOG.md`)

All notable changes to V-com.id are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed & Improved (Dev Environment Stability & Manual Audit Tooling)
- **Isolated Next.js Build Directories**: `next.config.ts` reads `NEXT_DIST_DIR` (default `.next`); cross-platform wrapper `scripts/with-env.mjs` keeps `npm run dev` / `npm run dev:two-host` strictly on `.next` while isolating `build`/`start` (`.next-build`), `test:e2e`/`test:e2e:public` (`.next-e2e`), `test:e2e:two-host` (`.next-e2e-host`), and `dev:smoke` (`.next-dev-smoke`). Added `.next-*` to `.gitignore`, ESLint, and TypeScript exclusions.
- **Managed Playwright WebServer**: `playwright.config.ts` + `scripts/playwright-webserver.mjs` start isolated builds with port-availability checks, `reuseExistingServer: false`, and full Windows process-tree teardown (`taskkill /T /F`) on pass or failure.
- **Dev Diagnostics, Cleanup & Smoke Suite**: added `npm run doctor` (`scripts/dev-doctor.mjs`), `npm run clean` (`scripts/dev-clean.mjs`, guards live port 3000 unless `--force`), `npm run dev:two-host`, and `npm run dev:smoke` (`scripts/dev-smoke.mjs`, cold & warm cache verification for path and two-host modes).
- **Test Env Consistency**: unified DB test env naming to `DATABASE_URL` and added `npm run check:env-names` (`scripts/check-env-names.mjs`) in CI.
- **Manual Audit & Documentation**: added auto-generated `docs/ROUTE_INVENTORY.md` (`npm run docs:routes` & CI `npm run check:routes`), `docs/MANUAL_AUDIT.md`, `docs/AUDIT_FINDINGS_TEMPLATE.md`, `docs/DEV.md`, updated `docs/TESTING.md` & `docs/FINAL_AUDIT.md`, and created `docs/pr/PR_PHASE_10D_FIX.md`.

## [1.0.0-rc.1] - 2026-12-07

### Added
- **Foundation & Architecture (Phase 0)**: Next.js 15 App Router, TypeScript strict, Tailwind CSS v4, Radix UI, `next-intl` bilingual routing (ID default `/`, EN `/en`), Vercel `sin1` region config.
- **Database, Auth & RLS (Phase 1)**: Core PostgreSQL schema, Supabase Auth (email/password + TOTP MFA), profiles, addresses, and strict Row Level Security on all tables.
- **Public Storefront Layout (Phase 2)**: Responsive bilingual header, footer, mobile navigation, theme support, homepage hero, service overview, and legal pages.
- **Catalog (Phase 3)**: Separate rental (`/sewa`) and purchase (`/beli`) catalogs with filters, sorting, pagination, ISR detail pages, and public product image storage.
- **Corporate Rental RFQ (Phase 4)**: Multi-item B2B quote request flow (`/penawaran`), quote review, and customer accept/reject workflow.
- **Cart & Checkout (Phase 5)**: Client cart persistence, atomic `create_order` RPC with stock ledger deduction, bank transfer instructions, and private signed-URL payment proof upload.
- **Self-Delivery Scheduling (Phase 6)**: Zone coverage lookup, delivery schedule booking (`/pengantaran`), and interactive Leaflet map.
- **Service Ticketing & Warranty Lookup (Phase 7)**: Authenticated repair ticketing (`/servis`), private photo attachments, estimate approval, and public Turnstile-protected warranty serial lookup (`/garansi`) with hashed IP rate limiting.
- **Customer Account, Blog CMS & SEO (Phase 8)**: Customer dashboard (`/akun`), UU PDP data export/deletion requests, sanitized Markdown blog (`/blog`), dynamic `sitemap.xml`, `robots.txt`, and JSON-LD metadata.
- **Admin Console (Phases 9A, 9B, 9C)**: Single Indonesian `/admin` route tree protected by middleware + server `requireAdmin()` + DB `is_admin()` (`aal2` MFA), covering dashboard, categories, products, stock ledger, RFQ & printable quote, orders & payment verification & surat jalan, delivery zones & schedule print, service tickets & receipt print, warranties, contact messages, UU PDP privacy requests, blog CMS, users & roles, CSV reports, settings, audit logs, and MFA management.
- **Quality & Security Hardening (Phase 10A)**: Strict CSP without `unsafe-eval`, automated admin guard static checker (`check:admin`), rollback-safe RLS test runner (`db:test`), i18n parity check (`i18n:check`), Playwright public/a11y suites, and security/performance/a11y documentation.
- **Transactional Email & Operations (Phase 10B)**: Idempotent `email_outbox` with rate limiting and exponential backoff, isolated Deno Edge Functions (`send-emails`, `admin-user-actions`), bilingual email templates + local preview script, orphan storage file cleanup, and pre-launch checker (`/admin/peluncuran`, `check:prelaunch`).
- **Release Readiness & CI/CD (Phase 10C)**:
  - Fail-closed `verifyCronSecret` (>= 32 chars, HTTP 503 when unset) and unit-tested `handleAdminUserAction` guard module (`supabase/functions/_shared/guards.ts`).
  - Migration `0030` wrapping all email enqueue functions and triggers in `EXCEPTION WHEN OTHERS` plus `plpgsql_check` extension.
  - Migration `0031` fixing invalid `updated_at` reference in `admin_handle_privacy_request` caught by `plpgsql_check` (`14_plpgsql_lint.sql`).
  - Complete RPC test coverage checker (`scripts/check-rpc-coverage.mjs`, `docs/RPC_COVERAGE.md`) and `supabase/tests/rls/15_rpc_coverage.sql` (22 cases, 60/60 client-callable RPCs covered, 205/205 total RLS/RPC cases passing on `xxygmrowmxiutzynbojl`).
  - GitHub Actions CI (`ci.yml`), weekly encrypted backup workflow (`backup.yml`, disabled by default), secret scanner (`scan:secrets`), Dependabot, PR/Issue templates, and CODEOWNERS.
  - Dynamic `GET /api/health` endpoint (`no-store`, 3s DB timeout), structured zero-PII server error logger (`src/lib/logging.ts`), and deployed URL verification script (`scripts/check-deployed.mjs`).
  - Final documentation suite (`README.md`, `README.id.md`, `SECURITY.md`, `CONTRIBUTING.md`, `docs/ADMIN_GUIDE.md`, `docs/LAUNCH.md`, `docs/FINAL_AUDIT.md`, `docs/MERGE_PLAN.md`).
- **Admin Host Separation (Phase 10D)**:
  - Migration-derived `scripts/check-rpc-coverage.mjs` parser (`CREATE`/`DROP`/`GRANT`/`REVOKE`) with unit tests (`rpc-coverage.test.ts`, 60/60 client RPCs).
  - Pure surface & host resolution module (`src/lib/surface.ts`), per-host security headers & robots (`src/lib/security-headers.ts`), fail-fast production `ADMIN_HOST` check (`src/lib/env.ts`), and host-only Supabase session cookies.
  - Two-host middleware (`src/middleware.ts`): clean URL rewrites (`/` -> `/admin`), 308 canonical redirects (`/admin/x` -> `/x`), strict 404 for public routes on admin host and for all `/admin` variants on public/unknown hosts.
  - Dedicated Indonesian-only "V-com Admin" auth flow (`/login`, `/lupa-password`, `/reset-password`, `/api/auth/admin-callback`) with immediate `signOut()` + zero-PII log for non-admin attempts.
  - Refactored all admin links/revalidation to `adminPath()` / `useAdminPath()` / `revalidateAdminPath()`; removed all `/admin` links from public UI and `robots.txt`; updated `admin-user-actions` CORS and staff email CTA links to `ADMIN_URL`.
  - Added 32 new Vitest unit & middleware matrix tests (`surface.test.ts`, `middleware.test.ts`), two-host Playwright E2E (`tests/e2e/admin-host.spec.ts`), and `--admin-url` support in `scripts/check-deployed.mjs`.
