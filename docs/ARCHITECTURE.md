# System Architecture (`docs/ARCHITECTURE.md`)

## 1. High-Level Topology

V-com.id is a monolithic Next.js 15 App Router application backed by Supabase (PostgreSQL 17, Auth, Storage, and Deno Edge Functions), deployed to Vercel in the Singapore region (`sin1`) to minimize latency for Indonesian users.

```mermaid
flowchart TB
  subgraph Client["Clients"]
    Pub["Public / Customer Browser (ID & EN)"]
    Adm["Admin Browser (ID + TOTP MFA aal2)"]
  end

  subgraph Vercel["Vercel (sin1) - Next.js 15"]
    MW["src/middleware.ts (i18n + session + /admin gate + CSP)"]
    PubApp["(public) & [locale] App Router"]
    AdmApp["(admin)/admin App Router + Server Actions"]
    Health["GET /api/health (dynamic, no-store)"]
  end

  subgraph Supabase["Supabase (v-com-id)"]
    PG["PostgreSQL 17 (31 migrations, RLS + SECURITY DEFINER RPCs)"]
    Auth["Supabase Auth (Email/Password + TOTP MFA)"]
    Store["Supabase Storage (2 public + 2 private buckets)"]
    Outbox["public.email_outbox + pg_cron/pg_net"]
    FnMail["Edge Function: send-emails (x-cron-secret)"]
    FnAdmin["Edge Function: admin-user-actions (JWT admin aal2)"]
  end

  Pub --> MW --> PubApp
  Adm --> MW --> AdmApp
  PubApp -->|"Anon / User JWT"| PG
  AdmApp -->|"Admin JWT (aal2)"| PG
  AdmApp -->|"Admin JWT (aal2)"| FnAdmin
  PubApp --> Store
  AdmApp --> Store
  PG --> Outbox --> FnMail -->|"HTTPS"| Resend["Resend API"]
  Health -->|"Anon read (3s timeout)"| PG
```

## 2. Pemisahan Dua Host, Routing & Internationalization (Fase 10D)

Satu kode dan satu proyek Vercel melayani **dua host terpisah** berdasarkan header `Host` (bukan `x-forwarded-host`) melalui [src/lib/surface.ts](../src/lib/surface.ts) dan [src/middleware.ts](../src/middleware.ts):

```mermaid
flowchart LR
  Req["Incoming Request (Host header)"] --> Surf["resolveSurface(Host, env)"]
  Surf -->|"Host == ADMIN_HOST"| AdmMW["Admin Host Pipeline (no next-intl)"]
  Surf -->|"Host == PUBLIC_HOST / unknown"| PubMW["Public Host Pipeline (next-intl)"]
  AdmMW -->|"/admin/*"| Redir308["308 -> /*"]
  AdmMW -->|"/login, /lupa-password, /reset-password"| AuthRW["Rewrite -> /admin-auth/*"]
  AdmMW -->|"Valid admin path (/ , /produk, ...)"| AdmRW["Rewrite -> /admin/* + getUser() + Admin CSP"]
  AdmMW -->|"Public path (/sewa, /en, /blog/x)"| Adm404["404 Not Found"]
  PubMW -->|"/admin, /en/admin, /ADMIN, //admin, /%61dmin (host mode)"| Pub404["404 Not Found"]
  PubMW -->|"Public routes"| PubApp["[locale] ISR / Dynamic + Public CSP"]
```

- **Mode `host` (`ADMIN_HOST` terisi, wajib di produksi)**:
  - Host admin (mis. `admin.v-com.id`) hanya melayani panel admin (URL bersih `/`, `/produk`, `/rfq`, ... lewat internal rewrite ke `/admin/...`), login admin khusus (`/login` -> `/admin-auth/login`), `/api/health`, `/api/auth/admin-callback`, dan `/robots.txt` (`Disallow: /`).
  - Host publik (mis. `v-com.id`) dan host tak dikenal (`*.vercel.app`) mengembalikan **404** untuk seluruh varian `/admin`, `/en/admin`, `/ADMIN`, `//admin`, `/%61dmin`, dan `/admin-auth/*`, serta tidak mencantumkan `/admin` di `robots.txt`, `sitemap.xml`, maupun bundel klien.
  - Cookie sesi Supabase bersifat **host-only** (atribut `Domain` dihapus eksplisit di `server.ts` & `supabase/middleware.ts`), sehingga sesi tidak pernah terbagi antara `v-com.id` dan `admin.v-com.id`.
- **Mode `path` (`ADMIN_HOST` kosong — dev, preview, CI)**: mempertahankan perilaku `/admin` pada host yang sama agar pengujian dan preview tetap berjalan.
- **Alternatif Jangka Panjang**: bila skala tim atau kebutuhan kepatuhan meningkat, pertimbangkan (1) memisahkan panel admin ke proyek Vercel terpisah agar kode admin tidak ikut ter-deploy ke proyek publik, atau (2) menambahkan pembatasan IP / Cloudflare Access / Vercel Firewall pada subdomain admin bila paket mendukung.

## 3. Authentication, Authorization & Defense in Depth

1. **Edge / Middleware (`src/middleware.ts`)**: Refreshes Supabase session cookies, applies security headers and CSP, redirects unauthenticated `/admin` requests to `/login?next=...`, and blocks non-admin access early.
2. **Server Layer (`src/features/admin/auth.ts`)**: Every admin `layout.tsx`, `page.tsx`, and Server Action explicitly calls `requireAdmin()`, verifying authenticated session, `profiles.role === 'admin'`, and `aal2` MFA status when `admin_mfa_required` is enabled. Enforced statically on every build/lint by `scripts/check-admin-guards.mjs` (33 route files + 42 Server Actions).
3. **Database Layer (PostgreSQL RLS & RPCs)**: Every table in `public` has RLS enabled. Privileged admin mutations execute through `SECURITY DEFINER` RPCs guarded by `public.is_admin()` (which checks `profiles.role = 'admin'` and JWT `aal = 'aal2'` when required) and record immutable rows in `public.admin_audit_logs`.
4. **Zero Service Role Key in App Code**: Next.js never holds `SUPABASE_SERVICE_ROLE_KEY`. The only components with elevated privileges are two isolated Deno Edge Functions (`send-emails` and `admin-user-actions`).

## 4. Database, Storage & Transactional Email

- **Migrations**: 31 immutable SQL migrations (`0001` through `0031`) covering catalog, RFQ, orders, atomic stock ledger, delivery zones/schedules, service tickets, warranties, blog CMS, privacy requests, admin audit log, email outbox, orphan file inspection, and `plpgsql_check` static analysis.
- **Storage Buckets**:
  - Public read (admin write): `product-images`, `blog-images`.
  - Private signed-URL access (owner + admin): `payment-proofs`, `service-photos`.
- **Email Outbox Pattern**: Business triggers enqueue minimal, non-sensitive payloads into `public.email_outbox` with idempotency keys, per-user hourly rate limits (30/hour), and `EXCEPTION WHEN OTHERS` guards so email issues never roll back business transactions. A `pg_cron` + `pg_net` job invokes `send-emails` every minute using a Vault-stored `x-cron-secret` (fail-closed HTTP 503 if unset or `< 32` chars).

## 5. Performance, Accessibility & Observability

- **Caching**: Catalog and blog pages use ISR (`revalidate`) with stateless `createPublicClient()` (no cookie reads); authenticated and admin pages are dynamic.
- **Accessibility**: Semantic landmarks, skip-to-content link, keyboard navigation, ARIA labels, and automated `@axe-core/playwright` WCAG 2.1 AA checks across key public pages.
- **Observability**: Structured minimal server error logging (`src/lib/logging.ts`, zero PII) + `/api/health` for external uptime monitors + Vercel Runtime Logs and Supabase Advisors.
