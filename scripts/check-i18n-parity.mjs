import fs from "node:fs";
import path from "node:path";

// Namespace khusus panel Admin dikecualikan karena /admin hanya Bahasa Indonesia.
const EXCLUDED_TOP_NAMESPACES = new Set(["admin", "adminLayout"]);

function collectKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

const idDir = path.resolve(process.cwd(), "src/messages/id");
const enDir = path.resolve(process.cwd(), "src/messages/en");

const idFiles = fs
  .readdirSync(idDir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""))
  .filter((ns) => !EXCLUDED_TOP_NAMESPACES.has(ns))
  .sort();

const enFiles = fs
  .readdirSync(enDir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""))
  .filter((ns) => !EXCLUDED_TOP_NAMESPACES.has(ns))
  .sort();

const missingFilesInEn = idFiles.filter((ns) => !enFiles.includes(ns));
const missingFilesInId = enFiles.filter((ns) => !idFiles.includes(ns));

let hasFailure = false;
if (missingFilesInEn.length > 0 || missingFilesInId.length > 0) {
  hasFailure = true;
  console.error("i18n namespace file parity FAILED:");
  if (missingFilesInEn.length > 0) {
    console.error("  Missing namespace files in en/:", missingFilesInEn);
  }
  if (missingFilesInId.length > 0) {
    console.error("  Missing namespace files in id/:", missingFilesInId);
  }
}

let totalKeys = 0;
for (const ns of idFiles) {
  if (!enFiles.includes(ns)) continue;
  const idJson = JSON.parse(fs.readFileSync(path.join(idDir, `${ns}.json`), "utf8"));
  const enJson = JSON.parse(fs.readFileSync(path.join(enDir, `${ns}.json`), "utf8"));

  const idKeys = new Set(collectKeys(idJson, ns));
  const enKeys = new Set(collectKeys(enJson, ns));
  totalKeys += idKeys.size;

  const missingInEn = [...idKeys].filter((k) => !enKeys.has(k));
  const missingInId = [...enKeys].filter((k) => !idKeys.has(k));

  if (missingInEn.length > 0 || missingInId.length > 0) {
    hasFailure = true;
    console.error(`i18n parity FAILED in namespace "${ns}":`);
    if (missingInEn.length > 0) {
      console.error(`  Missing in en/${ns}.json:`, missingInEn);
    }
    if (missingInId.length > 0) {
      console.error(`  Missing in id/${ns}.json:`, missingInId);
    }
  }
}

if (hasFailure) {
  process.exit(1);
}

console.log(
  `i18n parity check OK (${idFiles.length} namespaces, ${totalKeys} public/user keys matched; excluded admin-only namespaces: ${[...EXCLUDED_TOP_NAMESPACES].join(", ")}).`
);
