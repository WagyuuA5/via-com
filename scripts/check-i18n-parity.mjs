import fs from "node:fs";
import path from "node:path";

// Namespace khusus panel Admin dikecualikan karena /admin hanya Bahasa Indonesia.
const EXCLUDED_TOP_NAMESPACES = new Set(["admin", "adminLayout"]);

function collectKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    if (!prefix && EXCLUDED_TOP_NAMESPACES.has(k)) continue;
    const full = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

const idPath = path.resolve(process.cwd(), "src/messages/id.json");
const enPath = path.resolve(process.cwd(), "src/messages/en.json");

const idJson = JSON.parse(fs.readFileSync(idPath, "utf8"));
const enJson = JSON.parse(fs.readFileSync(enPath, "utf8"));

const idKeys = new Set(collectKeys(idJson));
const enKeys = new Set(collectKeys(enJson));

const missingInEn = [...idKeys].filter((k) => !enKeys.has(k));
const missingInId = [...enKeys].filter((k) => !idKeys.has(k));

if (missingInEn.length > 0 || missingInId.length > 0) {
  console.error("i18n parity check FAILED:");
  if (missingInEn.length > 0) {
    console.error("  Missing in en.json:", missingInEn);
  }
  if (missingInId.length > 0) {
    console.error("  Missing in id.json:", missingInId);
  }
  process.exit(1);
}

console.log(
  `i18n parity check OK (${idKeys.size} public/user keys matched; excluded admin-only namespaces: ${[...EXCLUDED_TOP_NAMESPACES].join(", ")}).`
);
