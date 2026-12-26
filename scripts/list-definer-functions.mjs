#!/usr/bin/env node
/**
 * Generator dokumentasi fungsi SECURITY DEFINER berbasis migration (tanpa koneksi DB).
 * Memindai supabase/migrations/*.sql secara berurutan untuk:
 *  - nama fungsi non-trigger berstatus SECURITY DEFINER
 *  - peran yang boleh EXECUTE (anon / authenticated / service_role)
 *  - penjaga keamanan di dalam tubuh fungsi (is_admin, auth.uid, aal2, rate-limit, search_path='')
 *  - memperbarui bagian tabel di docs/SECURITY.md bila dijalankan dengan --write.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MIGRATIONS_DIR = path.join(ROOT, "supabase", "migrations");
const SECURITY_MD = path.join(ROOT, "docs", "SECURITY.md");

function stripComments(sql) {
  return sql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--[^\n]*/g, "");
}

function parseRoles(roleText) {
  return roleText
    .toLowerCase()
    .split(",")
    .map((r) => r.trim().replace(/;$/, ""))
    .filter(Boolean);
}

function inferPurpose(name) {
  if (name === "check_warranty_by_serial")
    return "Cek garansi publik berdasarkan nomor seri + rate-limit hash IP";
  if (name === "submit_contact_message")
    return "Kirim pesan kontak publik dengan validasi panjang + rate-limit hash IP";
  if (name === "peek_admin_invitation")
    return "Verifikasi token undangan admin 256-bit (SHA-256) + rate-limit hash IP di host admin";
  if (name === "claim_admin_invitation")
    return "Klaim peran admin sekali pakai setelah email terverifikasi + rate-limit + audit log";
  if (name === "bootstrap_first_admin_invitation")
    return "Bootstrap undangan admin pertama khusus SQL Editor pemilik (di-REVOKE dari seluruh klien)";
  if (name === "is_admin")
    return "Helper otorisasi admin (peran admin + cek MFA aal2 bila wajib)";
  if (name.startsWith("admin_"))
    return `Operasi admin: ${name.replace(/^admin_/, "").replaceAll("_", " ")}`;
  if (name.includes("email"))
    return `Pengelolaan antrean email outbox (${name.replaceAll("_", " ")})`;
  if (name.includes("order"))
    return `Alur pesanan pelanggan (${name.replaceAll("_", " ")})`;
  if (name.includes("rfq"))
    return `Alur penawaran sewa korporat RFQ (${name.replaceAll("_", " ")})`;
  if (name.includes("service_ticket") || name.includes("ticket"))
    return `Alur tiket servis (${name.replaceAll("_", " ")})`;
  if (name.includes("privacy"))
    return `Permintaan privasi UU PDP (${name.replaceAll("_", " ")})`;
  return `Fungsi domain (${name.replaceAll("_", " ")})`;
}

function detectGuards(body) {
  const guards = [];
  if (/set\s+search_path\s*(=|to)\s*''/i.test(body))
    guards.push("search_path=''");
  if (/public\.is_admin\s*\(/i.test(body)) guards.push("is_admin()");
  if (/auth\.uid\s*\(/i.test(body)) guards.push("auth.uid()");
  if (/aal2/i.test(body)) guards.push("aal2");
  if (/rate_limit|warranty_lookup_logs|contact_rate|interval\s+'1\s+hour'|interval\s+'15\s+minutes'/i.test(body))
    guards.push("rate-limit");
  return guards.length > 0 ? guards.join(", ") : "internal/service-only";
}

export function scanDefinerFunctions() {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const fnMap = new Map();

  for (const file of files) {
    const raw = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    const clean = stripComments(raw);

    // Tangkap blok CREATE [OR REPLACE] FUNCTION ... AS $tag$ ... $tag$;
    const fnRe =
      /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+public\.([a-z0-9_]+)\s*\([\s\S]*?\)\s*RETURNS\s+([a-z0-9_." ]+)([\s\S]*?)(?:\$[a-z0-9_]*\$[\s\S]*?\$[a-z0-9_]*\$)[\s\S]*?;/gi;
    let m;
    while ((m = fnRe.exec(clean)) !== null) {
      const name = m[1].toLowerCase();
      const ret = m[2].trim().toLowerCase();
      const fullBlock = m[0];
      const isTrigger = ret === "trigger" || ret.startsWith("trigger ");
      const isDefiner = /SECURITY\s+DEFINER/i.test(fullBlock);
      const prev = fnMap.get(name);
      fnMap.set(name, {
        name,
        isTrigger,
        isDefiner,
        anon: prev ? prev.anon : !isTrigger,
        authenticated: prev ? prev.authenticated : !isTrigger,
        service: true,
        guards: detectGuards(fullBlock),
        lastFile: file,
      });
    }

    const dropRe =
      /DROP\s+FUNCTION\s+(?:IF\s+EXISTS\s+)?public\.([a-z0-9_]+)\s*(?:\([\s\S]*?\))?/gi;
    while ((m = dropRe.exec(clean)) !== null) {
      fnMap.delete(m[1].toLowerCase());
    }

    const revokeRe =
      /REVOKE\s+(?:ALL(?:\s+PRIVILEGES)?|EXECUTE)\s+ON\s+FUNCTION\s+public\.([a-z0-9_]+)\s*(?:\([\s\S]*?\))?\s+FROM\s+([^;]+);/gi;
    while ((m = revokeRe.exec(clean)) !== null) {
      const entry = fnMap.get(m[1].toLowerCase());
      if (!entry) continue;
      for (const r of parseRoles(m[2])) {
        if (r === "public" || r === "anon") entry.anon = false;
        if (r === "public" || r === "authenticated") entry.authenticated = false;
      }
    }

    const grantRe =
      /GRANT\s+(?:ALL(?:\s+PRIVILEGES)?|EXECUTE)\s+ON\s+FUNCTION\s+public\.([a-z0-9_]+)\s*(?:\([\s\S]*?\))?\s+TO\s+([^;]+);/gi;
    while ((m = grantRe.exec(clean)) !== null) {
      const entry = fnMap.get(m[1].toLowerCase());
      if (!entry) continue;
      for (const r of parseRoles(m[2])) {
        if (r === "public" || r === "anon") entry.anon = true;
        if (r === "public" || r === "authenticated") entry.authenticated = true;
        if (r === "service_role") entry.service = true;
      }
    }
  }

  // Fungsi internal yang di-REVOKE lewat blok DO dinamis (0023)
  const internalOnly = new Set([
    "claim_email_batch",
    "cleanup_old_warranty_lookups",
    "enqueue_email",
    "enqueue_staff_emails",
    "enqueue_user_email",
    "expire_stale_orders",
    "expire_stale_quotes",
    "generate_order_number",
    "generate_ticket_number",
    "log_admin_action",
    "mark_email_failed",
    "mark_email_sent",
  ]);

  const list = [];
  for (const entry of fnMap.values()) {
    if (entry.isTrigger || !entry.isDefiner) continue;
    if (internalOnly.has(entry.name)) {
      entry.anon = false;
      entry.authenticated = false;
    }
    list.push(entry);
  }

  return list.sort((a, b) => a.name.localeCompare(b.name));
}

function buildMarkdownSection(list) {
  const anonFns = list.filter((f) => f.anon);
  const authFns = list.filter((f) => !f.anon && f.authenticated);
  const svcFns = list.filter((f) => !f.anon && !f.authenticated);

  const lines = [
    "<!-- DEFINER_TABLE_START -->",
    "## Inventaris Fungsi `SECURITY DEFINER` & Penjelasan Advisors",
    "",
    `Dihasilkan otomatis dari \`supabase/migrations/*.sql\` oleh \`node scripts/list-definer-functions.mjs --write\`.`,
    `Total fungsi non-trigger \`SECURITY DEFINER\`: **${list.length}** (**${anonFns.length}** dapat dipanggil \`anon\`, **${authFns.length}** khusus \`authenticated\`, **${svcFns.length}** khusus \`service_role\`/internal).`,
    "",
    "### Penjelasan WARN Supabase Security Advisor",
    "",
    "- **`anon_security_definer_function_executable` (3 WARN — DISENGAJA & AMAN):**",
    "  1. `check_warranty_by_serial`: wajib `SECURITY DEFINER` agar pengunjung anonim dapat memeriksa status garansi berdasarkan nomor seri **tanpa** memiliki izin `SELECT` langsung ke tabel `warranties` (melindungi seluruh data seri & pemilik lain). Dilindungi `SET search_path = ''`, pembatasan laju (*rate-limit*) berbasis hash IP (`WARRANTY_HASH_SALT`), validasi panjang, serta respons seragam untuk mencegah enumerasi.",
    "  2. `submit_contact_message`: wajib `SECURITY DEFINER` agar pengunjung anonim dapat mengirim pesan kontak **tanpa** izin baca/tulis bebas ke tabel `contact_messages`. Dilindungi `SET search_path = ''`, validasi panjang & email, serta pembatasan laju berbasis hash IP (ditambah Cloudflare Turnstile di lapisan aplikasi).",
    "  3. `peek_admin_invitation`: wajib `SECURITY DEFINER` agar halaman `/daftar?token=...` di host admin dapat memeriksa kecocokan SHA-256 dari token acak 256-bit (64 hex) dan menampilkan email undangan terkunci **tanpa** membuka izin `SELECT` langsung ke tabel `admin_invitations` dan tanpa memakai `service_role`. Dilindungi `SET search_path = ''`, entropi 256-bit, masa berlaku 24 jam, sekali pakai, dan pembatasan laju berbasis hash IP.",
    "- **`authenticated_security_definer_function_executable` (DISENGAJA & AMAN):**",
    "  Seluruh RPC transaksi pelanggan (`create_order`, `submit_rfq`, `create_service_ticket`, dll.) dan seluruh RPC `admin_*` menggunakan `SECURITY DEFINER` dengan `SET search_path = ''` agar mutasi atomik (stok, nomor urut, log audit, antrean email) berjalan konsisten tanpa membuka hak `INSERT`/`UPDATE`/`DELETE` langsung pada tabel sensitif. Setiap fungsi memverifikasi `auth.uid()` (kepemilikan data) atau `public.is_admin()` (termasuk kewajiban MFA `aal2`).",
    "",
    "| Fungsi | Hak EXECUTE | Tujuan | Penjaga Internal |",
    "| --- | --- | --- | --- |",
  ];

  for (const f of list) {
    const roles = [];
    if (f.anon) roles.push("anon");
    if (f.authenticated) roles.push("authenticated");
    if (f.service) roles.push("service_role");
    lines.push(
      `| \`${f.name}\` | ${roles.join(", ")} | ${inferPurpose(f.name)} | ${f.guards} |`
    );
  }
  lines.push("<!-- DEFINER_TABLE_END -->");
  return lines.join("\n");
}

function main() {
  const list = scanDefinerFunctions();
  const md = buildMarkdownSection(list);
  const writeMode = process.argv.includes("--write");

  if (writeMode) {
    const current = fs.readFileSync(SECURITY_MD, "utf8");
    const startIdx = current.indexOf("<!-- DEFINER_TABLE_START -->");
    const endIdx = current.indexOf("<!-- DEFINER_TABLE_END -->");
    let next;
    if (startIdx !== -1 && endIdx !== -1) {
      next =
        current.slice(0, startIdx) +
        md +
        current.slice(endIdx + "<!-- DEFINER_TABLE_END -->".length);
    } else {
      next = `${current.trimEnd()}\n\n---\n\n${md}\n`;
    }
    fs.writeFileSync(SECURITY_MD, next, "utf8");
    console.log(
      `[list-definer-functions] Berhasil menulis ${list.length} fungsi SECURITY DEFINER ke docs/SECURITY.md.`
    );
  } else {
    console.log(md);
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(fileURLToPath(import.meta.url))
) {
  main();
}
