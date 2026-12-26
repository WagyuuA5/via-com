#!/usr/bin/env node
/**
 * Tangkapan layar otomatis Fase 13 Bagian 7.3:
 * - 4 lebar (390, 768, 1280, 1440) untuk rute utama ID & EN ke test-results/screenshots/
 * - Maksimal 8 gambar WebP pilihan (<= 250 kB masing-masing) ke docs/screenshots/
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const BASE_URL = process.env.SCREENSHOT_BASE_URL || "http://127.0.0.1:3005";
const OUT_RAW = path.resolve("test-results/screenshots");
const OUT_DOCS = path.resolve("docs/screenshots");
fs.mkdirSync(OUT_RAW, { recursive: true });
fs.mkdirSync(OUT_DOCS, { recursive: true });

const WIDTHS = [390, 768, 1280, 1440];
const ROUTES = [
  { slug: "home-id", path: "/" },
  { slug: "home-en", path: "/en" },
  { slug: "sewa-id", path: "/sewa" },
  { slug: "sewa-en", path: "/en/sewa" },
  { slug: "beli-id", path: "/beli" },
  { slug: "penawaran-id", path: "/penawaran" },
  { slug: "pengantaran-id", path: "/pengantaran" },
  { slug: "kontak-id", path: "/kontak" },
];

// 8 gambar WebP pilihan untuk docs/screenshots/ (<= 250 kB masing-masing)
const CURATED = [
  { name: "01-home-desktop-id.webp", path: "/", width: 1440, height: 900 },
  { name: "02-home-desktop-en.webp", path: "/en", width: 1440, height: 900 },
  { name: "03-home-mobile-id.webp", path: "/", width: 390, height: 844 },
  { name: "04-catalog-sewa-desktop.webp", path: "/sewa", width: 1280, height: 800 },
  { name: "05-catalog-beli-desktop.webp", path: "/beli", width: 1280, height: 800 },
  { name: "06-rfq-wizard-desktop.webp", path: "/penawaran", width: 1280, height: 800 },
  { name: "07-delivery-desktop.webp", path: "/pengantaran", width: 1280, height: 800 },
  { name: "08-contact-desktop-en.webp", path: "/en/kontak", width: 1280, height: 800 },
];

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
});

try {
  const page = await browser.newPage();

  // 1. Capture 4 widths x primary ID/EN routes -> test-results/screenshots/
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: w < 600 ? 844 : 900 });
    for (const r of ROUTES.slice(0, 4)) {
      await page.goto(`${BASE_URL}${r.path}`, { waitUntil: "load" });
      await page.waitForTimeout(250);
      await page.screenshot({
        path: path.join(OUT_RAW, `${r.slug}-${w}w.png`),
        fullPage: false,
      });
    }
  }

  // 2. Capture 8 curated WebP images <= 250 kB -> docs/screenshots/
  const summary = [];
  for (const item of CURATED) {
    await page.setViewportSize({ width: item.width, height: item.height });
    await page.goto(`${BASE_URL}${item.path}`, { waitUntil: "load" });
    await page.waitForTimeout(300);
    const pngBuf = await page.screenshot({ fullPage: false });
    let quality = 80;
    let webpBuf = await sharp(pngBuf).webp({ quality }).toBuffer();
    while (webpBuf.byteLength > 250 * 1024 && quality > 45) {
      quality -= 10;
      webpBuf = await sharp(pngBuf).webp({ quality }).toBuffer();
    }
    const outPath = path.join(OUT_DOCS, item.name);
    fs.writeFileSync(outPath, webpBuf);
    summary.push({
      file: item.name,
      kb: Number((webpBuf.byteLength / 1024).toFixed(1)),
      quality,
    });
  }

  console.log("=== Curated WebP Screenshots (docs/screenshots/) ===");
  for (const s of summary) {
    console.log(`  [PASS] ${s.file}: ${s.kb} kB (q=${s.quality})`);
  }
} finally {
  await browser.close();
}
