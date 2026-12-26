#!/usr/bin/env node
/**
 * Pratinjau lokal seluruh 20 templat email transaksional V-com.id (ID & EN) tanpa mengirim email.
 * Jalankan: npm run email:preview
 */
import fs from "node:fs";
import path from "node:path";

const renderTsPath = path.resolve(
  process.cwd(),
  "supabase/functions/send-emails/templates/render.ts"
);
if (!fs.existsSync(renderTsPath)) {
  console.error("render.ts tidak ditemukan.");
  process.exit(1);
}

// Gunakan Vitest/esbuild via dynamic tsx/node? Node 24 mendukung type-stripping native untuk .ts!
const mod = await import(
  `file:///${renderTsPath.replace(/\\/g, "/")}`
);

const samplePayload = {
  ref_number: "VCOM-2026-0001",
  entity_id: "00000000-0000-4000-8000-000000000001",
  status: "in_progress",
  company_name: "PT Contoh Nusantara",
  valid_until: "2026-12-31",
  courier_name: "JNE",
  tracking_number: "JNE123456789",
  delivery_date: "2026-12-15",
  delivery_window: "09:00-12:00",
  end_date: "2027-12-06",
  subject: "Pertanyaan Sewa 50 Unit",
  request_type: "export",
  link_path: "/akun",
};

const outDir = path.resolve(process.cwd(), ".email-preview");
fs.mkdirSync(outDir, { recursive: true });

let count = 0;
const sections = [];

for (const tpl of mod.ALL_EMAIL_TEMPLATES) {
  const locales = tpl.endsWith("_staff") ? ["id"] : ["id", "en"];
  for (const loc of locales) {
    const rendered = mod.renderEmailTemplate(
      tpl,
      loc,
      samplePayload,
      "https://v-com.id"
    );
    count += 1;
    console.log(`[${loc.toUpperCase()}] ${tpl} => ${rendered.subject}`);
    sections.push(
      `<section style="margin:24px auto;max-width:640px;border:1px solid #cbd5e1;border-radius:12px;padding:16px;background:#fff;">
        <h2 style="font-family:sans-serif;font-size:14px;color:#334155;">[${loc.toUpperCase()}] ${tpl} — ${mod.escapeHtml(rendered.subject)}</h2>
        ${rendered.html}
      </section>`
    );
  }
}

const outFile = path.join(outDir, "index.html");
fs.writeFileSync(
  outFile,
  `<!DOCTYPE html><html><head><meta charset="utf-8"><title>V-com Email Preview</title></head><body style="background:#e2e8f0;padding:16px;">${sections.join("\n")}</body></html>`,
  "utf8"
);
console.log(`\nBerhasil merender ${count} varian pratinjau ke ${outFile} (tanpa mengirim email).`);
