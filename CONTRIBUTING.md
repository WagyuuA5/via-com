# Contributing to V-com.id

## Branching & Commits

- Create feature branches from `develop` using `feat/<scope>` or `fix/<scope>`.
- Never push directly to `main` or `develop`.
- Use **Conventional Commits** (`feat:`, `fix:`, `docs:`, `ci:`, `chore:`, `test:`, `refactor:`). Keep commits small and scoped to one logical step.

## Database Migration Rules

- Never edit a migration file that has already been applied. Always add a new numbered migration in `supabase/migrations/`.
- When updating an existing function via `CREATE OR REPLACE FUNCTION`, keep the exact same parameter signature.
- Every new table must enable Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) with explicit least-privilege policies.
- Every new `SECURITY DEFINER` function must set `SET search_path TO ''` and be covered by a rollback-safe test in `supabase/tests/rls/`.

## Security Rules

- Never commit `.env`, `.env.local`, `.env.test.local`, or any secret token.
- Never reference or inject `SUPABASE_SERVICE_ROLE_KEY` in `src/`, `.github/`, `.env*`, or Vercel.
- Every route and Server Action under `/admin` must call `requireAdmin()` at the top of the handler (enforced by `npm run check:admin`).

## Required Pre-PR Checks

Run all checks locally before opening a pull request:

```bash
npm run scan:secrets
npm run i18n:check
npm run lint
npm run type-check
npm test
npm run build
```

For database changes, also run the rollback-safe RLS suite against a test database (`npm run db:test`) and verify zero errors from `14_plpgsql_lint.sql`.
