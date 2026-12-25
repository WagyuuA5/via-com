import { describe, expect, it } from "vitest";
import { buildSiteAssetUrl, isAnnouncementActiveNow } from "@/lib/site-content";
import {
  announcementBarSchema,
  clientLogoFormSchema,
  faqFormSchema,
  homeHeroSchema,
  sanitizePlainContentText,
  validateSiteAssetFile,
} from "../schemas-11c";

describe("Site Content CMS schemas & sanitization (Fase 11C)", () => {
  it("validates home_hero and announcement_bar schemas", () => {
    expect(
      homeHeroSchema.safeParse({
        headline: "Sewa Laptop Korporat Jabodetabek",
        subheadline: "Solusi perangkat IT fleksibel dan terpercaya untuk perusahaan Anda.",
      }).success
    ).toBe(true);

    expect(
      homeHeroSchema.safeParse({ headline: "Hi", subheadline: "Too short" }).success
    ).toBe(false);

    expect(
      announcementBarSchema.safeParse({
        enabled: true,
        text: "Promo sewa kuartal ini",
        link: "/penawaran",
      }).success
    ).toBe(true);

    expect(
      announcementBarSchema.safeParse({
        enabled: true,
        text: "Promo",
        link: "javascript:alert(1)",
      }).success
    ).toBe(false);
  });

  it("enforces announcement time windows accurately", () => {
    const now = Date.parse("2026-12-15T10:00:00Z");
    expect(
      isAnnouncementActiveNow(
        {
          enabled: true,
          text: "Aktif",
          starts_at: "2026-12-14T00:00:00Z",
          ends_at: "2026-12-16T00:00:00Z",
        },
        now
      )
    ).toBe(true);

    expect(
      isAnnouncementActiveNow(
        {
          enabled: true,
          text: "Sudah berakhir",
          starts_at: "2026-12-10T00:00:00Z",
          ends_at: "2026-12-14T00:00:00Z",
        },
        now
      )
    ).toBe(false);
  });

  it("requires non-empty logoPath for client logos and resolves local /images/* vs Storage URLs", () => {
    expect(
      clientLogoFormSchema.safeParse({
        name: "PT Surge",
        logoPath: "",
      }).success
    ).toBe(false);

    expect(
      clientLogoFormSchema.safeParse({
        name: "PT Surge",
        logoPath: "/images/logo-surge.png",
      }).success
    ).toBe(true);

    expect(buildSiteAssetUrl("/images/logo-surge.png")).toBe("/images/logo-surge.png");
    expect(buildSiteAssetUrl("/images/logo-persada.png")).toBe("/images/logo-persada.png");
    expect(buildSiteAssetUrl("https://cdn.example.com/logo.webp")).toBe(
      "https://cdn.example.com/logo.webp"
    );
  });

  it("rejects SVG and oversized files on site-assets upload", () => {
    expect(
      validateSiteAssetFile({ name: "logo.svg", size: 500, type: "image/svg+xml" }).ok
    ).toBe(false);
    expect(
      validateSiteAssetFile({ name: "logo.png", size: 3 * 1024 * 1024, type: "image/png" }).ok
    ).toBe(false);
    expect(
      validateSiteAssetFile({ name: "logo.webp", size: 120_000, type: "image/webp" }).ok
    ).toBe(true);
  });

  it("sanitizes HTML tags and validates FAQ & client logo schemas", () => {
    expect(sanitizePlainContentText("<b>Halo</b> <script>x()</script> dunia")).toBe(
      "Halo x() dunia"
    );
    expect(
      faqFormSchema.safeParse({
        groupKey: "home",
        locale: "id",
        question: "Berapa lama minimal sewa laptop?",
        answer: "Minimal sewa adalah 1 bulan untuk kebutuhan korporat.",
      }).success
    ).toBe(true);
    expect(
      clientLogoFormSchema.safeParse({
        name: "PT Contoh",
        logoPath: "logos/contoh.png",
        url: "https://contoh.co.id",
      }).success
    ).toBe(true);
  });
});
