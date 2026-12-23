# Changelog (`docs/CHANGELOG.md`)

All notable changes to V-com.id are documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added & Improved (Phase 14: Rebrand to Via Computer, Nationwide Manual Shipping, Legal Rewrite & UI Polish)
- **Hydration Fix (Part 1)**: Replaced `@radix-ui/react-accordion` in `src/components/ui/accordion.tsx` with a deterministic-ID accessible Accordion (`idPrefix + value`, zero `suppressHydrationWarning`) and removed `next/dynamic` from `AnnouncementBar`, eliminating React 19 `id="radix-..."` hydration mismatches.
- **Rebrand & Official Logo (Part 2)**: Rebranded all customer-facing copy, metadata, JSON-LD, email templates, print documents, and DB defaults (`0040_rebrand_via_computer.sql`) to **Via Computer** (no "PT" prefix); integrated official `public/images/via-computer-logo.png` in header, footer, and auth layout; updated `"VC"` monogram favicon; added automated `npm run check:brand` audit (0 leftovers).
- **Glass-Dynamic Auth UI (Part 3)**: Upgraded `/login`, `/register`, `/lupa-password`, and `/reset-password` with CSS-only blue-sky aurora background, desktop two-column benefits + glass form card, WCAG AA contrast, and reduced-motion/no-blur fallbacks.
- **Contact, Address & Map Removal (Part 4)**: Updated store address to `Jl. Inpres XI No. 54, RT 05/RW 08, Larangan, Kota Tangerang, Banten 15154` (Maps listing `"ViaComputer"`), removed `"Kontak WhatsApp Resmi"` block on `/kontak` & WA row in footer (keeping floating WA chooser), and removed all customer-side maps & OSM buttons while retaining Google Maps `"Petunjuk arah"`.
- **Indonesia-Wide Manual Shipping & Negotiation (Part 5)**: Added 38-province Kepmendagri region dataset (`src/lib/indonesia-regions.ts`, MIT `cahyadsn/wilayah`) with autocomplete + manual fallback, zero automatic shipping fees/estimates, and migration `0041_nationwide_shipping_negotiation.sql` (`admin_quote_order_shipping`, `customer_respond_shipping_quote` max 3 appeals, `admin_resolve_shipping_appeal`, payment unlocked + 24h timer starting only after shipping approval, RLS test `20_nationwide_shipping.sql` 6/6 PASS).
- **Legal Pages Rewrite & NIB/PIC Blocker (Part 6)**: Rewrote Privacy Policy and Terms & Conditions in full bilingual ID & EN (`docs/LEGAL_SOURCES.md` citing UU 27/2022, PP 33/2026, UU 8/1999, UU ITE, PP 80/2019, Permendag 19/2026), removed DRAFT banner, added NIB & Responsible Person inputs in `/admin/pengaturan` with launch blocker in `/admin/peluncuran`.
- **UI Polish & Marquee (Part 7)**: Fixed button/card/chip text wrapping (`max-w-full whitespace-normal`, `min-w-0 overflow-hidden`, `break-words`) and upgraded `"Dipercaya oleh"` seamless infinite CSS marquee (hidden when empty, zero sample logos).

### Added & Improved (Phase 13: Premium Polish, Real-Data Transition, Production Uploads, Lightbox, Bilingual Content & WhatsApp Modes)
- **Audit Corrections (Part 0)**: Added `public/favicon.ico` (resolved 404 resource), fixed `LocaleSwitcher` hydration race (27-route crawl 3/3 green), and added `scripts/list-definer-functions.mjs` generating the 79-function `SECURITY DEFINER` table in `docs/SECURITY.md`.
- **Real-Data Transition (Part 1)**: Added migration `0037_zone_fee_confirmed.sql` (`delivery_zones.fee_confirmed` default `false`, `admin_confirm_city_zone_fees`), admin per-zone/per-city fee confirmation UI, `18_zone_fee_confirmed.sql` (6/6 PASS), non-prod `FORCE_EMPTY_DATA` guard, `docs/GO_LIVE_DATA.md`, and `docs/DATA_ENTRY_GUIDE.md`.
- **Production Uploads (Part 2)**: Set `serverActions.bodySizeLimit: "4mb"`, added `src/lib/upload/limits.ts`, zero-dep Canvas client compressor (`client-compress.ts`), and `sharp` server processor (`server-image.ts`: magic-byte check, EXIF/GPS stripping, WebP resize, tiny `blurDataURL`).
- **Premium Visual Polish (Phase 13A)**: Upgraded design tokens (`tokens.css`, `globals.css`, `/dev/ui`), 2-column hero with CSS/SVG visual + real metrics, asymmetric Bento Services grid with rAF-throttled hover spotlight, animated timeline "Cara kerja", post-hero mobile floating CTA bar, post-scroll glass `ScrollHeader`, accessible Services dropdown, and refreshed brand OG image.
- **Product Cards, Lightbox & Quick View (Phase 13B)**: Upgraded `ProductCard` to 4:3 with spec chips and non-nested overlay buttons, added zero-dep lazy-loaded FLIP `ProductLightbox` (`lightbox-math.ts`, zoom/pan/swipe/a11y), `ProductQuickView`, product detail Share + Tabs + mobile sticky CTA, and `tests/e2e/lightbox.spec.ts`.
- **Full Bilingual Content (Phase 13C)**: Added migration `0038_bilingual_content.sql` (`products.name_en`, `products.description_en`, `categories.name_en`, `admin_set_category_name_en`), `19_bilingual_content.sql` (5/5 PASS), admin EN fields with "Salin dari ID", bilingual catalog queries/search, query+hash-preserving `LocaleSwitcher`, and `tests/e2e/language-audit.spec.ts`.
- **WhatsApp Modes (Part 6)**: Added migration `0039_whatsapp_mode.sql` (`chooser` | `first` | `round_robin`), `selectWhatsAppContact`, and mode selector in `/admin/pengaturan`.
- **Final Package (Part 7)**: Captured 8 curated WebP screenshots (`docs/screenshots/`, all ≤ 55 kB) and consolidated all open `PENDING` items into `docs/PRELAUNCH_CHECKLIST.md`.

### Added & Fixed (Phase 12: Audit Corrections, Real Store Data, Free Stack & Free Gmail Email Relay)
- **Audit Corrections (Part 1)**: Structured bilingual `operating_hours` (`src/lib/operating-hours.ts`, `/admin/pengaturan`, footer, kontak, pengantaran, servis, JSON-LD) with ID/EN locale-leakage E2E check; Leaflet activation via click/keyboard focus + SSR text alternative; responsive `WizardPageSkeleton` + `min-h-screen` on `<main>` (`CLS <= 0.02` across 360/390/768/1440 px); migration history `0034`–`0034d` in `docs/DATABASE.md`.
- **Real Store Data & Free Maps (Part 2)**: Seeded real store email (`viacomputertangerang@gmail.com`), phone (`+62 857-1111-7108`), and address (`Jl. Inpres IX RT 05 RW 08 No. 54, Larangan Ciledug, Tangerang, Banten 15154`) via `0035_seed_company_profile.sql` & `src/lib/store-profile.ts`; enabled `LocalBusiness` JSON-LD (omitting `geo` when coords null); added free Google Maps/OSM links, `tel:`/`mailto:`, and draggable admin coordinate picker in `/admin/pengaturan`.
- **Free Stack Mode & Cost Guard (Part 3)**: Added `docs/FREE_STACK.md`, explicit `ALLOW_ADMIN_PATH_IN_PRODUCTION=1` flag (warning in `/admin/peluncuran` & `check:prelaunch`), automated CI cost guard `scripts/check-free-stack.mjs` (`npm run check:free-stack`), and free continuity guidance in `docs/OPERATIONS.md`.
- **Free Transactional Email Without Domain (Part 4)**: Added `EMAIL_PROVIDER=gmail_script|resend|log` and `GmailScriptProvider` (`quota_exceeded` requeues to next 08:00 WIB), Google Apps Script relay (`docs/email/apps-script/Code.gs` & `README.md`), migration `0036_email_priority_cap.sql` (`priority` 1–3, `email_daily_cap` default 90), RLS test `17_email_cap.sql` (8/8 PASS), `/admin/email` priority/quota summary, and Gmail SMTP Auth guide in `docs/OPERATIONS.md`.

### Added & Improved (Phase 11: Dev Speed, Customer Motion, Unified WhatsApp & Site Content CMS)
- **Dev Speed & Payload Optimization (Part 0)**:
  - Split `src/messages/{id,en}.json` into 15 per-namespace files under `src/messages/{id,en}/*.json` with route-scoped `ClientMessagesProvider` (reducing client message payload on `/` by ~95% and on `/admin` by ~98%).
  - Lazy-loaded non-initial UI sheets/menus/switchers (`CartMiniSheet`, `UserMobileMenu`, `LocaleSwitcher`, `WhatsAppContactPicker`, `AnnouncementBar`) and enabled `experimental.optimizePackageImports`.
  - Promoted Turbopack (`next dev --turbopack`) to default `npm run dev` / `npm run dev:two-host` (keeping `dev:webpack` fallback) after benchmark verification via `scripts/dev-timing.mjs` (Ready 2.9s vs 10.9s; cold `/` 8.2s vs 30.9s; warm `/` 940ms vs 14.0s).
  - Added `npm run dev:prewarm` (`scripts/dev-prewarm.mjs`) and upgraded `npm run doctor` (disk `<2 GB` FAIL / `<5 GB` WARN, TEMP-on-C: check, Console Ninja detection, Windows Defender guidance).
- **Customer-Only Motion System & Skeletons (Phase 11A)**:
  - Added centralized motion tokens in `src/styles/motion.css` (imported only in customer layout; 0 bytes added to `/admin` bundle) and lightweight components under `src/components/motion/` (`MotionProvider` with reduced-motion & `lite` hardware detection, `Reveal`, `RevealGroup`, `CountUp`, `Marquee`, `ScrollHeader`, `ScrollProgress`, `RouteProgress`, `SuccessCheck`).
  - Added layout-matching `loading.tsx` skeletons across customer routes and mobile 4× CPU performance budget test suite (`tests/perf/motion-budget.spec.ts`, `docs/MOTION.md`).
  - Removed accidental `zod` client import in `src/features/rfq/utils.ts`, dropping `/penawaran` First Load JS to `135 kB` (`< 160 kB` target).
- **Unified Click-to-Chat WhatsApp (Phase 11B)**:
  - Created pure client-safe `src/lib/whatsapp.ts` and server Zod schema `src/lib/whatsapp-schema.ts` with Admin 1 (`+62 856-9454-0860`) and Admin 2 (`+62 857-1111-7108`) defaults.
  - Replaced scattered manual `wa.me` links with unified `WhatsAppContactButton` + accessible `WhatsAppContactPicker` (popover/bottom sheet, `localStorage` last-contact memory, no-JS fallback to `/kontak`, Organization `contactPoint` JSON-LD).
  - Applied migration `0032_whatsapp_setting.sql` (`app_settings.whatsapp_contacts`) and added admin management UI in `/admin/pengaturan`.
- **Site Content CMS (Phase 11C)**:
  - Applied migrations `0033`–`0034d`: `site_content_blocks` (`home_hero`, `announcement_bar`), `faqs`, `client_logos`, `testimonials` (DB-enforced `consent_confirmed`), `products.is_featured`/`featured_order`, `site-assets` bucket (PNG/JPG/WebP <= 2 MB, SVG blocked), 8 `SECURITY DEFINER` admin RPCs, separated `TO anon` / `TO authenticated` RLS policies, and 16-assertion RLS test `16_site_content.sql`.
  - Connected customer pages to tagged cache (`getPublicSiteContent`, `revalidateTag("site-content")`) with automatic ID fallback and hidden empty client/testimonial slots.
  - Built `/admin/konten` (no animations, protected by `requireAdmin()`, 51/51 admin Server Actions, 68/68 RPC coverage) and added informative hero check in `/admin/peluncuran`.

### Fixed & Improved (Dev Environment Stability & Manual Audit Tooling)
- **Isolated Next.js Build Directories**: `next.config.ts` reads `NEXT_DIST_DIR` (default `.next`); cross-platform wrapper `scripts/with-env.mjs` keeps `npm run dev` / `npm run dev:two-host` strictly on `.next` while isolating `build`/`start` (`.next-build`), `test:e2e`/`test:e2e:public` (`.next-e2e`), `test:e2e:two-host` (`.next-e2e-host`), and `dev:smoke` (`.next-dev-smoke`). Added `.next-*` to `.gitignore`, ESLint, and TypeScript exclusions.
- **Managed Playwright WebServer**: `playwright.config.ts` + `scripts/playwright-webserver.mjs` start isolated builds with port-availability checks, `reuseExistingServer: false`, and full Windows process-tree teardown (`taskkill /T /F`) on pass or failure.
- **Dev Diagnostics, Cleanup & Smoke Suite**: added `npm run doctor` (`scripts/dev-doctor.mjs`), `npm run clean` (`scripts/dev-clean.mjs`, guards live port 3000 unless `--force`), `npm run dev:two-host`, and `npm run dev:smoke` (`scripts/dev-smoke.mjs`, cold & warm cache verification for path and two-host modes).
- **Test Env Consistency**: unified DB test env naming to `DATABASE_URL` and added `npm run check:env-names` (`scripts/check-env-names.mjs`) in CI.
- **Manual Audit & Documentation**: added auto-generated `docs/ROUTE_INVENTORY.md` (`npm run docs:routes` & CI `npm run check:routes`), `docs/MANUAL_AUDIT.md`, `docs/AUDIT_FINDINGS_TEMPLATE.md`, `docs/DEV.md`, and updated `docs/TESTING.md` & `docs/FINAL_AUDIT.md`.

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
