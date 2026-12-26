#!/usr/bin/env node
/**
 * Daftar & panduan eksekusi rangkaian tes RLS/RPC (supabase/tests/rls/*.sql).
 * Seluruh skrip bersifat 100% rollback-safe (berakhir RAISE EXCEPTION 'RLS_TEST_RESULT:...').
 */
import fs from "node:fs";
import path from "node:path";

const rlsDir = path.resolve(process.cwd(), "supabase/tests/rls");
const files = fs
  .readdirSync(rlsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

console.log(`=== V-com.id RLS Test Suite (${files.length} skrip) ===`);
for (const file of files) {
  console.log(`  - supabase/tests/rls/${file}`);
}
console.log("");
console.log("Cara menjalankan:");
console.log("  1. Supabase SQL Editor (project v-com-id / xxygmrowmxiutzynbojl): tempel & Run tiap skrip.");
console.log("  2. Postgres lokal (setelah `supabase start`):");
console.log("     for f in supabase/tests/rls/*.sql; do psql \"$DATABASE_URL\" -f \"$f\"; done");
console.log("  Pastikan seluruh kunci pada keluaran RLS_TEST_RESULT bernilai \"PASS\".");
