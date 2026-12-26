#!/usr/bin/env node
/**
 * Verifikasi otomatis URL hasil deploy (preview / produksi) — hanya baca (read-only).
 * Penggunaan:
 *   Mode path: node scripts/check-deployed.mjs https://preview.v-com.id
 *   Mode host: node scripts/check-deployed.mjs https://v-com.id --admin-url https://admin.v-com.id
 */
import http from "node:http";

const args = process.argv.slice(2);
let rawPublicUrl = "";
let rawAdminUrl = "";

for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--admin-url" && args[i + 1]) {
    rawAdminUrl = args[i + 1].trim();
    i += 1;
  } else if (!args[i].startsWith("--") && !rawPublicUrl) {
    rawPublicUrl = args[i].trim();
  }
}

if (!rawPublicUrl || !/^https?:\/\/[^/\s]+/i.test(rawPublicUrl)) {
  console.error(
    "Penggunaan: node scripts/check-deployed.mjs <https://url-publik> [--admin-url <https://url-admin>]"
  );
  process.exit(1);
}

if (rawAdminUrl && !/^https?:\/\/[^/\s]+/i.test(rawAdminUrl)) {
  console.error("Format --admin-url tidak valid:", rawAdminUrl);
  process.exit(1);
}

const baseUrl = rawPublicUrl.replace(/\/+$/, "");
const adminBaseUrl = rawAdminUrl ? rawAdminUrl.replace(/\/+$/, "") : "";
const isHttps = baseUrl.startsWith("https://");
const checks = [];

function record(name, pass, detail) {
  checks.push({ name, pass, detail });
  console.log(`  [${pass ? "PASS" : "FAIL"}] ${name} — ${detail}`);
}

async function fetchNoRedirect(origin, path) {
  const parsed = new URL(`${origin}${path}`);
  // RFC 6761 fallback di Windows Node: *.localhost diarahkan ke 127.0.0.1 dengan header Host asli
  if (parsed.protocol === "http:" && parsed.hostname.endsWith(".localhost")) {
    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: "127.0.0.1",
          port: Number(parsed.port) || 80,
          path: `${parsed.pathname}${parsed.search}`,
          method: "GET",
          headers: {
            Host: parsed.host,
            "User-Agent": "VcomDeployChecker/1.1",
          },
        },
        (res) => {
          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => {
            const body = Buffer.concat(chunks).toString("utf8");
            const headers = new Headers();
            for (const [k, v] of Object.entries(res.headers)) {
              if (Array.isArray(v)) headers.set(k, v.join(", "));
              else if (typeof v === "string") headers.set(k, v);
            }
            resolve({
              status: res.statusCode ?? 0,
              headers,
              text: async () => body,
              json: async () => JSON.parse(body),
            });
          });
        }
      );
      req.on("error", reject);
      req.end();
    });
  }

  return fetch(`${origin}${path}`, {
    redirect: "manual",
    headers: { "User-Agent": "VcomDeployChecker/1.1" },
  });
}

console.log(`=== V-com.id Deployed URL Verification: ${baseUrl}${adminBaseUrl ? ` + admin=${adminBaseUrl}` : ""} ===`);

try {
  // 1. Beranda + Security Headers + Vercel region
  const homeRes = await fetchNoRedirect(baseUrl, "/");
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
    record("07_vercel_region_sin1", vercelId.includes("sin1"), `x-vercel-id=${vercelId}`);
  } else {
    record("07_vercel_region_check", true, "bukan server Vercel (x-vercel-id tidak ada)");
  }

  // 2. /admin & /en/admin behavior on public host
  const adminRes = await fetchNoRedirect(baseUrl, "/admin");
  const enAdminRes = await fetchNoRedirect(baseUrl, "/en/admin");

  if (adminBaseUrl) {
    record("08_public_admin_404", adminRes.status === 404, `status=${adminRes.status}`);
    record("09_public_en_admin_404", enAdminRes.status === 404, `status=${enAdminRes.status}`);
  } else {
    const adminLoc = adminRes.headers.get("location") ?? "";
    record(
      "08_admin_anon_redirect",
      [302, 307].includes(adminRes.status) && adminLoc.includes("/login"),
      `status=${adminRes.status} location=${adminLoc}`
    );
    const enAdminLoc = enAdminRes.headers.get("location") ?? "";
    record(
      "09_en_admin_redirect",
      [302, 307].includes(enAdminRes.status) && enAdminLoc.endsWith("/admin"),
      `status=${enAdminRes.status} location=${enAdminLoc}`
    );
  }

  // 3. robots.txt publik (TIDAK menyebut /admin)
  const robotsRes = await fetchNoRedirect(baseUrl, "/robots.txt");
  const robotsTxt = await robotsRes.text();
  record(
    "10_public_robots_txt",
    robotsRes.status === 200 &&
      !robotsTxt.includes("/admin") &&
      robotsTxt.includes("Disallow: /api/"),
    `status=${robotsRes.status}`
  );

  // 4. sitemap.xml
  const sitemapRes = await fetchNoRedirect(baseUrl, "/sitemap.xml");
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
  const notFoundRes = await fetchNoRedirect(baseUrl, "/rute-tidak-ada-cek-deploy-10d");
  record("12_not_found_404", notFoundRes.status === 404, `status=${notFoundRes.status}`);

  // 6. /api/health publik
  const healthRes = await fetchNoRedirect(baseUrl, "/api/health");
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
    const assetRes = await fetchNoRedirect(baseUrl, staticMatch[0]);
    const assetCc = assetRes.headers.get("cache-control") ?? "";
    record(
      "14_static_cache_header",
      assetRes.status === 200 && (assetCc.includes("immutable") || assetCc.includes("max-age")),
      `${staticMatch[0]} cc=${assetCc}`
    );
  } else {
    record("14_static_cache_header", true, "tidak ada tautan /_next/static/ terdeteksi");
  }

  // 8. Pemeriksaan host admin (--admin-url)
  if (adminBaseUrl) {
    const aRoot = await fetchNoRedirect(adminBaseUrl, "/");
    const ah = aRoot.headers;
    const aCsp = ah.get("content-security-policy") ?? "";
    record(
      "15_admin_root_redirect_login",
      [302, 307].includes(aRoot.status) && (ah.get("location") ?? "").includes("/login"),
      `status=${aRoot.status} location=${ah.get("location") ?? ""}`
    );
    record(
      "16_admin_noindex_nostore_referrer",
      (ah.get("x-robots-tag") ?? "").includes("noindex") &&
        (ah.get("cache-control") ?? "").includes("no-store") &&
        (ah.get("referrer-policy") ?? "") === "no-referrer",
      `robots=${ah.get("x-robots-tag")} ref=${ah.get("referrer-policy")}`
    );
    record(
      "17_admin_csp_strict",
      aCsp.includes("frame-ancestors 'none'") && !aCsp.includes("openstreetmap"),
      "admin CSP ketat tanpa OSM"
    );

    const aRobots = await fetchNoRedirect(adminBaseUrl, "/robots.txt");
    const aRobotsTxt = (await aRobots.text()).trim();
    record(
      "18_admin_robots_disallow_all",
      aRobots.status === 200 && aRobotsTxt === "User-agent: *\nDisallow: /",
      `status=${aRobots.status}`
    );

    const aSewa = await fetchNoRedirect(adminBaseUrl, "/sewa");
    const aBlogSlug = await fetchNoRedirect(adminBaseUrl, "/blog/x");
    record(
      "19_admin_public_routes_404",
      aSewa.status === 404 && aBlogSlug.status === 404,
      `/sewa=${aSewa.status} /blog/x=${aBlogSlug.status}`
    );

    const aHealth = await fetchNoRedirect(adminBaseUrl, "/api/health");
    const aHealthJson = await aHealth.json().catch(() => ({}));
    record(
      "20_admin_api_health_ok",
      aHealth.status === 200 && aHealthJson.status === "ok" && aHealthJson.db === "ok",
      `status=${aHealth.status} db=${aHealthJson.db ?? "?"}`
    );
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
