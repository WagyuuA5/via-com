#!/usr/bin/env node
/**
 * Pemeriksa cakupan tes RPC berbasis replay migration (tanpa koneksi DB di CI).
 * - Membaca supabase/migrations/*.sql secara berurutan:
 *   CREATE [OR REPLACE] FUNCTION, DROP FUNCTION, GRANT EXECUTE, REVOKE [ALL|EXECUTE]
 * - Mengecualikan fungsi trigger (RETURNS trigger) dan fungsi internal
 *   (yang di-REVOKE dari anon & authenticated atau tercatat di INTERNAL_FUNCTION_ALLOWLIST).
 * - Mencocokkan fungsi client-callable dengan pemanggilan nyata di supabase/tests/rls/*.sql.
 * - Keluar dengan kode 1 bila ada fungsi client-callable tanpa tes.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Aturan tertulis untuk fungsi internal yang di-REVOKE melalui blok DO dinamis (mis. migration 0023)
 * atau khusus worker/trigger/helper internal.
 */
export const INTERNAL_FUNCTION_ALLOWLIST = {
  claim_email_batch: "Internal worker Edge Function send-emails (service_role only); diuji di 12_email.sql",
  cleanup_old_warranty_lookups: "Utilitas pembersihan terjadwal internal (non-client)",
  enqueue_email: "Internal dipanggil trigger email & fungsi helper; diuji di 12_email.sql",
  enqueue_staff_emails: "Internal dipanggil trigger email staf; diuji di 12_email.sql",
  enqueue_user_email: "Internal dipanggil trigger email pelanggan; diuji di 12_email.sql",
  expire_stale_orders: "Utilitas kedaluwarsa pesanan terjadwal internal (non-client)",
  expire_stale_quotes: "Utilitas kedaluwarsa penawaran terjadwal internal (non-client)",
  generate_order_number: "Helper internal dipanggil dari create_order()",
  generate_ticket_number: "Helper internal dipanggil dari create_service_ticket()",
  log_admin_action: "Helper internal dipanggil dari seluruh RPC admin_*",
  mark_email_failed: "Internal worker Edge Function send-emails (service_role only); diuji di 12_email.sql",
  mark_email_sent: "Internal worker Edge Function send-emails (service_role only)",
};

export const NON_FUNCTIONAL_TEST_FILES = new Set([
  "10_function_privileges.sql",
  "14_plpgsql_lint.sql",
]);

export function stripSqlComments(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/--[^\n]*/g, "");
}

function parseRoles(roleText) {
  return roleText
    .toLowerCase()
    .split(",")
    .map((r) => r.trim().replace(/;$/, ""))
    .filter(Boolean);
}

/**
 * Replay berurutan statement CREATE FUNCTION, DROP FUNCTION, REVOKE, GRANT
 * dari daftar `{ file, sql }` (terurut nama file).
 */
export function analyzeMigrations(migrationEntries) {
  const fnMap = new Map();

  for (const { file, sql } of migrationEntries) {
    const clean = stripSqlComments(sql);
    const events = [];

    const createRe =
      /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+public\.([a-z0-9_]+)\s*\(([\s\S]*?)\)\s*RETURNS\s+([a-z0-9_." ]+)/gi;
    let m;
    while ((m = createRe.exec(clean)) !== null) {
      events.push({
        pos: m.index,
        kind: "create",
        name: m[1].toLowerCase(),
        ret: m[3].trim().toLowerCase(),
      });
    }

    const dropRe =
      /DROP\s+FUNCTION\s+(?:IF\s+EXISTS\s+)?public\.([a-z0-9_]+)\s*(?:\([\s\S]*?\))?/gi;
    while ((m = dropRe.exec(clean)) !== null) {
      events.push({
        pos: m.index,
        kind: "drop",
        name: m[1].toLowerCase(),
      });
    }

    const revokeRe =
      /REVOKE\s+(?:ALL(?:\s+PRIVILEGES)?|EXECUTE)\s+ON\s+FUNCTION\s+public\.([a-z0-9_]+)\s*(?:\([\s\S]*?\))?\s+FROM\s+([^;]+);/gi;
    while ((m = revokeRe.exec(clean)) !== null) {
      events.push({
        pos: m.index,
        kind: "revoke",
        name: m[1].toLowerCase(),
        roles: parseRoles(m[2]),
      });
    }

    const grantRe =
      /GRANT\s+(?:ALL(?:\s+PRIVILEGES)?|EXECUTE)\s+ON\s+FUNCTION\s+public\.([a-z0-9_]+)\s*(?:\([\s\S]*?\))?\s+TO\s+([^;]+);/gi;
    while ((m = grantRe.exec(clean)) !== null) {
      events.push({
        pos: m.index,
        kind: "grant",
        name: m[1].toLowerCase(),
        roles: parseRoles(m[2]),
      });
    }

    events.sort((a, b) => a.pos - b.pos);

    for (const ev of events) {
      if (ev.kind === "create") {
        const isTrigger = ev.ret === "trigger" || ev.ret.startsWith("trigger ");
        const existing = fnMap.get(ev.name);
        if (!existing) {
          fnMap.set(ev.name, {
            name: ev.name,
            isTrigger,
            anonExec: !isTrigger,
            authExec: !isTrigger,
            firstSeen: file,
          });
        } else {
          if (!isTrigger) existing.isTrigger = false;
        }
      } else if (ev.kind === "drop") {
        fnMap.delete(ev.name);
      } else if (ev.kind === "revoke") {
        const entry = fnMap.get(ev.name);
        if (!entry) continue;
        for (const role of ev.roles) {
          if (role === "public") {
            entry.anonExec = false;
            entry.authExec = false;
          } else if (role === "anon") {
            entry.anonExec = false;
          } else if (role === "authenticated") {
            entry.authExec = false;
          }
        }
      } else if (ev.kind === "grant") {
        const entry = fnMap.get(ev.name);
        if (!entry) continue;
        for (const role of ev.roles) {
          if (role === "public") {
            entry.anonExec = true;
            entry.authExec = true;
          } else if (role === "anon") {
            entry.anonExec = true;
          } else if (role === "authenticated") {
            entry.authExec = true;
          }
        }
      }
    }
  }

  return [...fnMap.values()]
    .filter((f) => !f.isTrigger)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function analyzeRpcCoverage(
  migrationEntries,
  testEntries,
  allowlist = INTERNAL_FUNCTION_ALLOWLIST
) {
  const allFns = analyzeMigrations(migrationEntries);
  const functionalTests = testEntries
    .filter((t) => !NON_FUNCTIONAL_TEST_FILES.has(t.file))
    .map((t) => ({ file: t.file, clean: stripSqlComments(t.sql) }));

  const clientFns = [];
  const internalFns = [];

  for (const fn of allFns) {
    const callRe = new RegExp(`(?:public\\.)?\\b${fn.name}\\s*\\(`, "i");
    const hits = functionalTests.filter((t) => callRe.test(t.clean)).map((t) => t.file);
    const isRevokedFromAllClients = !fn.anonExec && !fn.authExec;
    const isAllowlisted = fn.name in allowlist;

    if (isRevokedFromAllClients || isAllowlisted) {
      internalFns.push({
        ...fn,
        hits,
        reason: isAllowlisted
          ? allowlist[fn.name]
          : "Di-REVOKE dari PUBLIC/anon/authenticated di migration",
      });
    } else {
      clientFns.push({ ...fn, hits });
    }
  }

  const covered = clientFns.filter((f) => f.hits.length > 0);
  const uncovered = clientFns.filter((f) => f.hits.length === 0);

  return { allFns, clientFns, internalFns, covered, uncovered };
}

export function runRepoRpcCoverageAudit(rootDir = process.cwd()) {
  const migrationsDir = path.resolve(rootDir, "supabase/migrations");
  const rlsDir = path.resolve(rootDir, "supabase/tests/rls");

  const migrationEntries = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((file) => ({
      file,
      sql: fs.readFileSync(path.join(migrationsDir, file), "utf8"),
    }));

  const testEntries = fs
    .readdirSync(rlsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((file) => ({
      file,
      sql: fs.readFileSync(path.join(rlsDir, file), "utf8"),
    }));

  return analyzeRpcCoverage(migrationEntries, testEntries);
}

const isDirectRun =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  const { allFns, clientFns, internalFns, covered, uncovered } =
    runRepoRpcCoverageAudit();

  console.log("=== V-com.id RPC Test Coverage Audit (Migration-Derived) ===");
  console.log(
    `Total fungsi non-trigger public: ${allFns.length} | Client-callable: ${clientFns.length} | Internal: ${internalFns.length}`
  );
  console.log(
    `Client-callable tertutup: ${covered.length}/${clientFns.length} | Belum tertutup: ${uncovered.length}`
  );

  if (process.argv.includes("--matrix")) {
    console.log("\n| # | Fungsi | Berkas Tes RLS |");
    console.log("|---|---|---|");
    clientFns.forEach((f, idx) => {
      console.log(
        `| ${idx + 1} | \`public.${f.name}\` | ${f.hits.join(", ") || "NONE"} |`
      );
    });
  }

  if (uncovered.length > 0) {
    console.log("\n[BELUM TERTUTUP TES FUNGSIONAL]");
    for (const f of uncovered) {
      console.log(`  [MISS] public.${f.name} (pertama di ${f.firstSeen})`);
    }
    process.exit(1);
  }

  console.log(
    "\nRPC coverage check OK: seluruh fungsi client-callable memiliki tes fungsional nyata."
  );
}
