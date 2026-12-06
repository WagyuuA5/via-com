#!/usr/bin/env node
/**
 * Verifikasi otomatis URL hasil deploy (preview / produksi) — hanya baca (read-only).
 * Penggunaan: node scripts/check-deployed.mjs https://v-com.id
 */
const rawUrl = (process.argv[2] ?? "").trim();

if (!rawUrl || !/^https?:\/\/[^/\s]+/i.test(rawUrl)) {
  console.error("Penggunaan: node scripts/check-deployed.mjs <https://url-deploy>");
  process.exit(1);
}

const baseUrl = rawUrl.replace(/\/+$/, "");
const isHttps = baseUrl.startsWith("https://");
const checks = [];

function record(name, pass, detail) {
  checks.push({ name, pass, detail });
  console.log(`  [${pass ? "PASS" : "FAIL"}] ${name} — ${detail}`);
}

async function fetchNoRedirect(path) {
  return fetch(`${baseUrl}${path}`, {
    redirect: "manual",
    headers: { "User-Agent": "VcomDeployChecker/1.0" },
  });
}

console.log(`=== V-com.id Deployed URL Verification: ${baseUrl} ===`);

try {
  // 1. Beranda + Security Headers + Vercel region
  const homeRes = await fetchNoRedirect("/");
  const homeHtml = await homeRes.text();
  const h = homeRes.headers;

  record("01_home_http_200", homeRes.status === 200, `status=${homeRes.status}`);

  const csp = h.get("content-security-policy") ?? "";
  record(
    "02_csp_strict",
    csp.includes("frame-ancestors 'none'") && !csp.includes("unsafe-eval"),
    csp ? "CSP hadir tanpa unsafe-eval" : "CSP hilang"
  );

  if (isHttps) {
    const hsts = h.get("strict-transport-security") ?? "";
    record("03_hsts_present", hsts.toLowerCase().includes("max-age="), hsts || "hilang");
  } else {
    record("03_hsts_skipped_http", true, "URL lokal HTTP (HSTS aktif pada HTTPS)");
  }

  record(
    "04_nosniff_header",
    (h.get("x-content-type-options") ?? "").toLowerCase() === "nosniff",
    h.get("x-content-type-options") ?? "hilang"
  );
  record(
    "05_referrer_policy",
    (h.get("referrer-policy") ?? "").length > 0,
    h.get("referrer-policy") ?? "hilang"
  );
  record(
    "06_permissions_policy",
    (h.get("permissions-policy") ?? "").includes("camera=()"),
    h.get("permissions-policy") ?? "hilang"
  );

  const vercelId = h.get("x-vercel-id");
  if (vercelId) {
    record(
      "07_vercel_region_sin1",
      vercelId.includes("sin1"),
      `x-vercel-id=${vercelId}`
    );
  } else {
    record("07_vercel_region_check", true, "bukan server Vercel (x-vercel-id tidak ada)");
  }

  // 2. /admin & /en/admin protection
  const adminRes = await fetchNoRedirect("/admin");
  const adminLoc = adminRes.headers.get("location") ?? "";
  record(
    "08_admin_anon_redirect",
    [302, 307].includes(adminRes.status) && adminLoc.includes("/login"),
    `status=${adminRes.status} location=${adminLoc}`
  );

  const enAdminRes = await fetchNoRedirect("/en/admin");
  const enAdminLoc = enAdminRes.headers.get("location") ?? "";
  record(
    "09_en_admin_redirect",
    [302, 307].includes(enAdminRes.status) && enAdminLoc.endsWith("/admin"),
    `status=${enAdminRes.status} location=${enAdminLoc}`
  );

  // 3. robots.txt
  const robotsRes = await fetchNoRedirect("/robots.txt");
  const robotsTxt = await robotsRes.text();
  record(
    "10_robots_txt",
    robotsRes.status === 200 &&
      robotsTxt.includes("Disallow: /admin") &&
      robotsTxt.includes("Disallow: /api/"),
    `status=${robotsRes.status}`
  );

  // 4. sitemap.xml
  const sitemapRes = await fetchNoRedirect("/sitemap.xml");
  const sitemapXml = await sitemapRes.text();
  record(
    "11_sitemap_xml",
    sitemapRes.status === 200 &&
      sitemapXml.includes("<urlset") &&
      !sitemapXml.includes("/admin") &&
      !sitemapXml.includes("/api/health"),
    `status=${sitemapRes.status} len=${sitemapXml.length}`
  );

  // 5. 404 handling
  const notFoundRes = await fetchNoRedirect("/rute-tidak-ada-cek-deploy-10c");
  record("12_not_found_404", notFoundRes.status === 404, `status=${notFoundRes.status}`);

  // 6. /api/health
  const healthRes = await fetchNoRedirect("/api/health");
  const healthCc = healthRes.headers.get("cache-control") ?? "";
  const healthJson = await healthRes.json().catch(() => ({}));
  record(
    "13_api_health_ok",
    healthRes.status === 200 &&
      healthCc.includes("no-store") &&
      healthJson.status === "ok" &&
      healthJson.db === "ok" &&
      !("version" in healthJson),
    `status=${healthRes.status} db=${healthJson.db ?? "?"} cc=${healthCc}`
  );

  // 7. Static asset cache header
  const staticMatch = homeHtml.match(/\/_next\/static\/[^"'\s<>]+/);
  if (staticMatch) {
    const assetRes = await fetchNoRedirect(staticMatch[0]);
    const assetCc = assetRes.headers.get("cache-control") ?? "";
    record(
      "14_static_cache_header",
      assetRes.status === 200 && (assetCc.includes("immutable") || assetCc.includes("max-age")),
      `${staticMatch[0]} cc=${assetCc}`
    );
  } else {
    record("14_static_cache_header", true, "tidak ada tautan /_next/static/ terdeteksi");
  }
} catch (err) {
  console.error("Gagal menghubungi URL:", err instanceof Error ? err.message : String(err));
  process.exit(1);
}

const failed = checks.filter((c) => !c.pass);
console.log(`\nRingkasan: ${checks.length - failed.length}/${checks.length} PASS, ${failed.length} FAIL`);
if (failed.length > 0) {
  process.exit(1);
}
