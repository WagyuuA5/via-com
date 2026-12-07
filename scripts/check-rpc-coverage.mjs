#!/usr/bin/env node
/**
 * Pemeriksa cakupan tes RPC untuk seluruh fungsi di schema public (10C).
 * - Mengekstrak semua fungsi non-trigger di public dari supabase/migrations/*.sql
 * - Memisahkan fungsi internal (allowlist tertulis & beralasan, selaras pg_proc xxygmrowmxiutzynbojl)
 * - Memindai supabase/tests/rls/*.sql (kecuali 10_function_privileges.sql & 14_plpgsql_lint.sql)
 *   untuk memastikan setiap fungsi yang dapat dipanggil klien BENAR-BENAR dipanggil di tes fungsional.
 * - Keluar dengan kode 1 bila ada fungsi klien tanpa tes.
 */
import fs from "node:fs";
import path from "node:path";

/**
 * Daftar tertulis fungsi internal (REVOKE dari anon & authenticated pada pg_proc).
 * Setiap entri wajib memiliki alasan jelas.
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

const NON_FUNCTIONAL_TEST_FILES = new Set([
  "10_function_privileges.sql",
  "14_plpgsql_lint.sql",
]);

function stripSqlComments(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/--[^\n]*/g, "");
}

function collectPublicFunctions(migrationsDir) {
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const fnMap = new Map(); // name -> { isTrigger, firstSeen }
  const fnRe =
    /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+public\.([a-z0-9_]+)\s*\(([\s\S]*?)\)\s*RETURNS\s+([a-z0-9_." ]+)/gi;

  for (const file of files) {
    const raw = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    const clean = stripSqlComments(raw);
    let m;
    while ((m = fnRe.exec(clean)) !== null) {
      const name = m[1].toLowerCase();
      const ret = m[3].trim().toLowerCase();
      const isTrigger = ret === "trigger" || ret.startsWith("trigger ");
      if (!fnMap.has(name)) {
        fnMap.set(name, { name, isTrigger, firstSeen: file });
      } else if (!isTrigger) {
        fnMap.get(name).isTrigger = false;
      }
    }
  }

  return [...fnMap.values()]
    .filter((f) => !f.isTrigger)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function collectTestCalls(rlsDir, fnNames) {
  const files = fs
    .readdirSync(rlsDir)
    .filter((f) => f.endsWith(".sql") && !NON_FUNCTIONAL_TEST_FILES.has(f))
    .sort();

  const texts = files.map((file) => ({
    file,
    clean: stripSqlComments(fs.readFileSync(path.join(rlsDir, file), "utf8")),
  }));

  const coverage = new Map();
  for (const name of fnNames) {
    const callRe = new RegExp(`(?:public\\.)?\\b${name}\\s*\\(`, "i");
    const hits = texts.filter((t) => callRe.test(t.clean)).map((t) => t.file);
    coverage.set(name, hits);
  }
  return coverage;
}

const migrationsDir = path.resolve(process.cwd(), "supabase/migrations");
const rlsDir = path.resolve(process.cwd(), "supabase/tests/rls");

const allFns = collectPublicFunctions(migrationsDir);
const coverage = collectTestCalls(
  rlsDir,
  allFns.map((f) => f.name)
);

const clientFns = [];
const internalFns = [];

for (const fn of allFns) {
  const hits = coverage.get(fn.name) ?? [];
  if (fn.name in INTERNAL_FUNCTION_ALLOWLIST) {
    internalFns.push({ ...fn, hits, reason: INTERNAL_FUNCTION_ALLOWLIST[fn.name] });
  } else {
    clientFns.push({ ...fn, hits });
  }
}

const covered = clientFns.filter((f) => f.hits.length > 0);
const uncovered = clientFns.filter((f) => f.hits.length === 0);

console.log("=== V-com.id RPC Test Coverage Audit ===");
console.log(
  `Total fungsi non-trigger public: ${allFns.length} | Client-callable: ${clientFns.length} | Internal allowlist: ${internalFns.length}`
);
console.log(
  `Client-callable tertutup: ${covered.length}/${clientFns.length} | Belum tertutup: ${uncovered.length}`
);

if (process.argv.includes("--matrix")) {
  console.log("\n| # | Fungsi | Berkas Tes RLS |");
  console.log("|---|---|---|");
  clientFns.forEach((f, idx) => {
    console.log(`| ${idx + 1} | \`public.${f.name}\` | ${f.hits.join(", ") || "NONE"} |`);
  });
}

if (uncovered.length > 0) {
  console.log("\n[BELUM TERTUTUP TES FUNGSIONAL]");
  for (const f of uncovered) {
    console.log(`  [MISS] public.${f.name} (pertama di ${f.firstSeen})`);
  }
  process.exit(1);
}

console.log("\nRPC coverage check OK: seluruh fungsi client-callable memiliki tes fungsional nyata.");
