# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| `1.0.x` (planned release) | Yes |
| Pre-1.0 development branches | Best-effort |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Send a private report to:

- Email: `viacomputertangerang@gmail.com`

Include:
1. Affected route, RPC, or Edge Function.
2. Steps to reproduce and potential impact.
3. Any proof-of-concept payloads (without accessing or exfiltrating real customer data).

## Response Targets

- Initial acknowledgment: within 2 business days.
- Triage and severity assessment: within 5 business days.
- Coordinated fix and disclosure: targeted within 14 days for high/critical issues.

## Security Architecture Highlights

- Strict Row Level Security (RLS) on all tables in `public`.
- Defense-in-depth admin authorization: middleware + server-side `requireAdmin()` + database `is_admin()` with mandatory `aal2` MFA.
- Zero `SUPABASE_SERVICE_ROLE_KEY` usage in Next.js, `.env`, Vercel, or GitHub Actions.
- Detailed technical security documentation is maintained in [docs/SECURITY.md](docs/SECURITY.md).

## Admin Host Separation Threat Model (Phase 10D)

- **Benefits**: Isolates admin session cookies (strictly host-only, no `Domain` attribute), eliminates `/admin` discovery on the public origin (returns 404 for `/admin`, `/en/admin`, `/ADMIN`, `//admin`, `/%61dmin`), applies stricter admin-only CSP/noindex/no-store/no-referrer headers, and restricts `admin-user-actions` CORS to `ADMIN_URL`.
- **Limits (Not a Replacement for Auth)**: Host separation reduces attack surface and cross-surface session exposure, **never** replaces RLS, `is_admin()` with `aal2` MFA, or server-side `requireAdmin()` on every admin page and Server Action.
- **Long-Term Alternatives**: When team size or compliance requirements grow, consider (1) splitting the admin console into a separate Vercel project so admin code is never deployed to the public origin, and/or (2) adding IP allowlisting / Cloudflare Access / Vercel Firewall on the admin subdomain.
- **Explicit Path Mode in Free Tier (`ALLOW_ADMIN_PATH_IN_PRODUCTION=1`)**: When two separate hosts are not yet available, operators may explicitly opt in to serving `/admin` on the same host by setting `ALLOW_ADMIN_PATH_IN_PRODUCTION=1` (otherwise production fails fast when `ADMIN_HOST` is empty). Even in path mode, every admin page and Server Action remains strictly protected by Supabase authentication, mandatory `aal2` MFA, database RLS (`is_admin()`), and server-side `requireAdmin()`.
