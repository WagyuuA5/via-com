# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| `1.0.x` (planned release) | Yes |
| Pre-1.0 development branches | Best-effort |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Send a private report to:

- Email: `security@PLACEHOLDER-v-com.id` (replace with production security inbox before go-live)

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
