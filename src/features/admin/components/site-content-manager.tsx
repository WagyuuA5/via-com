"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, Trash2, Upload } from "lucide-react";
import { FormSection } from "@/components/admin/form-section";
import { ToastBanner } from "@/components/admin/status-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { adminPath } from "@/lib/surface";
import {
  adminArchiveClientLogoAction,
  adminArchiveFaqAction,
  adminArchiveTestimonialAction,
  adminSetProductFeaturedAction,
  adminUploadSiteAssetAction,
  adminUpsertClientLogoAction,
  adminUpsertContentBlockAction,
  adminUpsertFaqAction,
  adminUpsertTestimonialAction,
} from "../actions-11c";
import type { AdminSiteContentData } from "../queries-11c";
import { FAQ_GROUPS, type ContentLocale, type FaqGroupKey } from "../schemas-11c";

type TabId = "banner" | "hero" | "faq" | "logos" | "testimonials" | "featured";

export function SiteContentManager({
  data,
  publicSiteOrigin,
}: {
  data: AdminSiteContentData;
  publicSiteOrigin: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("banner");
  const [locale, setLocale] = useState<ContentLocale>("id");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  // State Banner
  const [bannerEnabled, setBannerEnabled] = useState<Record<ContentLocale, boolean>>({
    id: Boolean(data.banner.id?.enabled),
    en: Boolean(data.banner.en?.enabled),
  });
  const [bannerText, setBannerText] = useState<Record<ContentLocale, string>>({
    id: data.banner.id?.text ?? "",
    en: data.banner.en?.text ?? "",
  });
  const [bannerLink, setBannerLink] = useState<Record<ContentLocale, string>>({
    id: data.banner.id?.link ?? "",
    en: data.banner.en?.link ?? "",
  });
  const [bannerStarts, setBannerStarts] = useState<Record<ContentLocale, string>>({
    id: data.banner.id?.starts_at ?? "",
    en: data.banner.en?.starts_at ?? "",
  });
  const [bannerEnds, setBannerEnds] = useState<Record<ContentLocale, string>>({
    id: data.banner.id?.ends_at ?? "",
    en: data.banner.en?.ends_at ?? "",
  });

  // State Hero
  const [heroHeadline, setHeroHeadline] = useState<Record<ContentLocale, string>>({
    id: data.hero.id?.headline ?? "",
    en: data.hero.en?.headline ?? "",
  });
  const [heroSubheadline, setHeroSubheadline] = useState<Record<ContentLocale, string>>({
    id: data.hero.id?.subheadline ?? "",
    en: data.hero.en?.subheadline ?? "",
  });
  const [heroPrimaryCta, setHeroPrimaryCta] = useState<Record<ContentLocale, string>>({
    id: data.hero.id?.primary_cta_label ?? "",
    en: data.hero.en?.primary_cta_label ?? "",
  });
  const [heroSecondaryCta, setHeroSecondaryCta] = useState<Record<ContentLocale, string>>({
    id: data.hero.id?.secondary_cta_label ?? "",
    en: data.hero.en?.secondary_cta_label ?? "",
  });

  // State FAQ baru
  const [faqGroup, setFaqGroup] = useState<FaqGroupKey>("home");
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");
  const [faqOrder, setFaqOrder] = useState(0);

  // State Logo Klien baru
  const [logoName, setLogoName] = useState("");
  const [logoPath, setLogoPath] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoOrder, setLogoOrder] = useState(0);

  // State Testimoni baru
  const [testiQuote, setTestiQuote] = useState("");
  const [testiAuthor, setTestiAuthor] = useState("");
  const [testiRole, setTestiRole] = useState("");
  const [testiCompany, setTestiCompany] = useState("");
  const [testiOrder, setTestiOrder] = useState(0);
  const [testiConsent, setTestiConsent] = useState(false);
  const [testiActive, setTestiActive] = useState(false);

  function runAction(fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) {
    setFeedback(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? "Terjadi kesalahan." });
        return;
      }
      setFeedback({ ok: true, text: res.message ?? "Perubahan disimpan." });
      router.refresh();
    });
  }

  const enHeroMissing = Boolean(data.hero.id && !data.hero.en);
  const enBannerMissing = Boolean(data.banner.id?.enabled && !data.banner.en?.text);

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "banner", label: "Banner" },
    { id: "hero", label: "Hero Beranda" },
    { id: "faq", label: `FAQ (${data.faqs.length})` },
    { id: "logos", label: `Logo Klien (${data.clientLogos.length})` },
    { id: "testimonials", label: `Testimoni (${data.testimonials.length})` },
    { id: "featured", label: "Produk Unggulan" },
  ];

  return (
    <div className="space-y-6">
      <ToastBanner ok={feedback?.ok ?? false} message={feedback?.text ?? null} />

      {/* Bar navigasi tab & tautan cepat */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Tab konten situs">
          {tabs.map((item) => (
            <Button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              variant={tab === item.id ? "primary" : "outline"}
              size="sm"
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={adminPath("/pengaturan")}>Kontak WhatsApp & Pengaturan</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={publicSiteOrigin} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pratinjau Situs</span>
            </a>
          </Button>
        </div>
      </div>

      {/* Pemilih bahasa untuk tab yang multibahasa */}
      {tab === "banner" || tab === "hero" || tab === "faq" || tab === "testimonials" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Bahasa Konten:</span>
          {(["id", "en"] as const).map((loc) => (
            <Button
              key={loc}
              type="button"
              size="sm"
              variant={locale === loc ? "primary" : "outline"}
              onClick={() => setLocale(loc)}
            >
              {loc.toUpperCase()}
            </Button>
          ))}
          {tab === "hero" && enHeroMissing ? (
            <Badge variant="warning">Terjemahan EN Hero belum diisi (fallback ke ID)</Badge>
          ) : null}
          {tab === "banner" && enBannerMissing ? (
            <Badge variant="warning">Terjemahan EN Banner belum diisi (fallback ke ID)</Badge>
          ) : null}
        </div>
      ) : null}

      {/* TAB 1: BANNER */}
      {tab === "banner" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAction(() =>
              adminUpsertContentBlockAction({
                key: "announcement_bar",
                locale,
                value: {
                  enabled: bannerEnabled[locale],
                  text: bannerText[locale],
                  link: bannerLink[locale],
                  starts_at: bannerStarts[locale] || null,
                  ends_at: bannerEnds[locale] || null,
                },
              })
            );
          }}
        >
          <FormSection
            title={`Banner Pengumuman (${locale.toUpperCase()})`}
            description="Tampil di atas header situs pelanggan bila aktif dan berada dalam jendela waktu."
          >
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={bannerEnabled[locale]}
                onChange={(e) =>
                  setBannerEnabled((p) => ({ ...p, [locale]: e.target.checked }))
                }
                className="h-4 w-4"
              />
              <span>Aktifkan banner pengumuman</span>
            </label>
            <div className="space-y-1">
              <Label htmlFor="banner-text">Teks Banner (maks 200 karakter)</Label>
              <Input
                id="banner-text"
                maxLength={200}
                value={bannerText[locale]}
                onChange={(e) =>
                  setBannerText((p) => ({ ...p, [locale]: e.target.value }))
                }
                placeholder="Contoh: Pengantaran armada internal gratis area Jakarta Pusat."
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="banner-link">Tautan Opsional (/jalur atau https://...)</Label>
              <Input
                id="banner-link"
                maxLength={300}
                value={bannerLink[locale]}
                onChange={(e) =>
                  setBannerLink((p) => ({ ...p, [locale]: e.target.value }))
                }
                placeholder="/penawaran"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="banner-start">Mulai (ISO / opsional)</Label>
                <Input
                  id="banner-start"
                  value={bannerStarts[locale]}
                  onChange={(e) =>
                    setBannerStarts((p) => ({ ...p, [locale]: e.target.value }))
                  }
                  placeholder="2026-12-15T00:00:00+07:00"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="banner-end">Berakhir (ISO / opsional)</Label>
                <Input
                  id="banner-end"
                  value={bannerEnds[locale]}
                  onChange={(e) =>
                    setBannerEnds((p) => ({ ...p, [locale]: e.target.value }))
                  }
                  placeholder="2026-12-31T23:59:59+07:00"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" isLoading={isPending}>
                Simpan Banner ({locale.toUpperCase()})
              </Button>
            </div>
          </FormSection>
        </form>
      ) : null}

      {/* TAB 2: HERO */}
      {tab === "hero" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAction(() =>
              adminUpsertContentBlockAction({
                key: "home_hero",
                locale,
                value: {
                  headline: heroHeadline[locale],
                  subheadline: heroSubheadline[locale],
                  primary_cta_label: heroPrimaryCta[locale],
                  secondary_cta_label: heroSecondaryCta[locale],
                },
              })
            );
          }}
        >
          <FormSection
            title={`Hero Beranda (${locale.toUpperCase()})`}
            description="Menggantikan teks hero bawaan di beranda. Kosongkan bila ingin memakai teks bawaan berkas pesan."
          >
            <div className="space-y-1">
              <Label htmlFor="hero-headline">Judul Utama (5–160 karakter)</Label>
              <Input
                id="hero-headline"
                required
                minLength={5}
                maxLength={160}
                value={heroHeadline[locale]}
                onChange={(e) =>
                  setHeroHeadline((p) => ({ ...p, [locale]: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="hero-sub">Subjudul (10–400 karakter)</Label>
              <Textarea
                id="hero-sub"
                required
                minLength={10}
                maxLength={400}
                rows={3}
                value={heroSubheadline[locale]}
                onChange={(e) =>
                  setHeroSubheadline((p) => ({ ...p, [locale]: e.target.value }))
                }
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="hero-cta1">Label Tombol Utama (opsional)</Label>
                <Input
                  id="hero-cta1"
                  maxLength={60}
                  value={heroPrimaryCta[locale]}
                  onChange={(e) =>
                    setHeroPrimaryCta((p) => ({ ...p, [locale]: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="hero-cta2">Label Tombol Sekunder (opsional)</Label>
                <Input
                  id="hero-cta2"
                  maxLength={60}
                  value={heroSecondaryCta[locale]}
                  onChange={(e) =>
                    setHeroSecondaryCta((p) => ({ ...p, [locale]: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" isLoading={isPending}>
                Simpan Hero ({locale.toUpperCase()})
              </Button>
            </div>
          </FormSection>
        </form>
      ) : null}

      {/* TAB 3: FAQ */}
      {tab === "faq" ? (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                const res = await adminUpsertFaqAction({
                  groupKey: faqGroup,
                  locale,
                  question: faqQuestion,
                  answer: faqAnswer,
                  sortOrder: faqOrder,
                  isActive: true,
                });
                if (res.ok) {
                  setFaqQuestion("");
                  setFaqAnswer("");
                }
                return res;
              });
            }}
          >
            <FormSection
              title={`Tambah FAQ (${locale.toUpperCase()})`}
              description="FAQ aktif akan menggantikan daftar bawaan pada grup terkait sekaligus memperbarui JSON-LD FAQPage."
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="faq-group">Grup Halaman</Label>
                  <select
                    id="faq-group"
                    value={faqGroup}
                    onChange={(e) => setFaqGroup(e.target.value as FaqGroupKey)}
                    className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    {FAQ_GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="faq-order">Urutan (0–999)</Label>
                  <Input
                    id="faq-order"
                    type="number"
                    min={0}
                    max={999}
                    value={faqOrder}
                    onChange={(e) => setFaqOrder(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="faq-q">Pertanyaan (5–240 karakter)</Label>
                <Input
                  id="faq-q"
                  required
                  minLength={5}
                  maxLength={240}
                  value={faqQuestion}
                  onChange={(e) => setFaqQuestion(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="faq-a">Jawaban (5–2000 karakter)</Label>
                <Textarea
                  id="faq-a"
                  required
                  minLength={5}
                  maxLength={2000}
                  rows={3}
                  value={faqAnswer}
                  onChange={(e) => setFaqAnswer(e.target.value)}
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="primary" isLoading={isPending}>
                  Tambah FAQ
                </Button>
              </div>
            </FormSection>
          </form>

          <div className="space-y-2">
            {data.faqs
              .filter((f) => f.locale === locale)
              .map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-card p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{f.groupKey}</Badge>
                      <Badge variant={f.isActive ? "success" : "warning"}>
                        {f.isActive ? "Aktif" : "Nonaktif"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Urutan #{f.sortOrder}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-foreground">{f.question}</p>
                    <p className="text-xs text-muted-foreground">{f.answer}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() =>
                        runAction(() =>
                          adminUpsertFaqAction({
                            ...f,
                            isActive: !f.isActive,
                          })
                        )
                      }
                    >
                      {f.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => {
                        if (window.confirm("Hapus/arsipkan FAQ ini?")) {
                          runAction(() => adminArchiveFaqAction(f.id));
                        }
                      }}
                      aria-label="Hapus FAQ"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      ) : null}

      {/* TAB 4: LOGO KLIEN */}
      {tab === "logos" ? (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                const res = await adminUpsertClientLogoAction({
                  name: logoName,
                  logoPath,
                  url: logoUrl,
                  sortOrder: logoOrder,
                  isActive: true,
                });
                if (res.ok) {
                  setLogoName("");
                  setLogoPath("");
                  setLogoUrl("");
                }
                return res;
              });
            }}
          >
            <FormSection
              title="Tambah Klien / Logo Klien"
              description="Bagian Dipercaya Oleh di beranda HANYA tampil bila ada minimal 1 klien aktif. Logo bersifat opsional (PNG/JPG/WebP, maks 2 MB); bila kosong, nama klien tampil sebagai lencana teks."
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="logo-name">Nama Perusahaan</Label>
                  <Input
                    id="logo-name"
                    required
                    minLength={2}
                    maxLength={100}
                    value={logoName}
                    onChange={(e) => setLogoName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="logo-order">Urutan</Label>
                  <Input
                    id="logo-order"
                    type="number"
                    min={0}
                    max={999}
                    value={logoOrder}
                    onChange={(e) => setLogoOrder(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="logo-upload">Unggah Logo ke site-assets (PNG/JPG/WebP, maks 2 MB)</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="logo-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const fd = new FormData();
                      fd.set("file", f);
                      fd.set("folder", "logos");
                      runAction(async () => {
                        const res = await adminUploadSiteAssetAction(fd);
                        if (res.ok) setLogoPath(res.data.path);
                        return res;
                      });
                    }}
                    className="text-xs"
                  />
                  <Upload className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="logo-path">Path Logo Storage (opsional, otomatis setelah unggah)</Label>
                  <Input
                    id="logo-path"
                    value={logoPath}
                    onChange={(e) => setLogoPath(e.target.value)}
                    placeholder="Opsional — kosongkan untuk menampilkan nama saja"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="logo-url">URL Situs Klien (opsional, https://...)</Label>
                  <Input
                    id="logo-url"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://perusahaan.co.id"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="primary" isLoading={isPending}>
                  Tambah Logo Klien
                </Button>
              </div>
            </FormSection>
          </form>

          <div className="space-y-2">
            {data.clientLogos.map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{l.name}</span>
                    <Badge variant={l.isActive ? "success" : "warning"}>
                      {l.isActive ? "Aktif" : "Nonaktif"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {l.logoPath} {l.url ? `· ${l.url}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() =>
                      runAction(() =>
                        adminUpsertClientLogoAction({
                          ...l,
                          url: l.url ?? "",
                          isActive: !l.isActive,
                        })
                      )
                    }
                  >
                    {l.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => {
                      if (window.confirm(`Hapus/arsipkan logo ${l.name}?`)) {
                        runAction(() => adminArchiveClientLogoAction(l.id));
                      }
                    }}
                    aria-label={`Hapus logo ${l.name}`}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* TAB 5: TESTIMONI */}
      {tab === "testimonials" ? (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                const res = await adminUpsertTestimonialAction({
                  locale,
                  quote: testiQuote,
                  authorName: testiAuthor,
                  authorRole: testiRole,
                  company: testiCompany,
                  sortOrder: testiOrder,
                  isActive: testiActive,
                  consentConfirmed: testiConsent,
                });
                if (res.ok) {
                  setTestiQuote("");
                  setTestiAuthor("");
                  setTestiRole("");
                  setTestiCompany("");
                  setTestiConsent(false);
                  setTestiActive(false);
                }
                return res;
              });
            }}
          >
            <FormSection
              title={`Tambah Testimoni (${locale.toUpperCase()})`}
              description="Persetujuan publikasi (consent_confirmed) WAJIB dicentang sebelum testimoni dapat diaktifkan."
            >
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-slate-700">
                <strong className="text-[#0A3D91]">
                  Pemberitahuan Sistem Ulasan Baru:
                </strong>{" "}
                Testimoni di beranda dan halaman publik kini bersumber dari
                ulasan pelanggan di menu{" "}
                <Link
                  href="/admin/ulasan"
                  className="font-semibold text-[#0A3D91] underline"
                >
                  Ulasan Pelanggan (/admin/ulasan)
                </Link>
                . Data lama di bawah tetap dipertahankan sebagai arsip.
              </div>
              <div className="space-y-1">
                <Label htmlFor="t-quote">Kutipan (10–600 karakter)</Label>
                <Textarea
                  id="t-quote"
                  required
                  minLength={10}
                  maxLength={600}
                  rows={3}
                  value={testiQuote}
                  onChange={(e) => setTestiQuote(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="t-author">Nama</Label>
                  <Input
                    id="t-author"
                    required
                    minLength={2}
                    maxLength={100}
                    value={testiAuthor}
                    onChange={(e) => setTestiAuthor(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="t-role">Jabatan</Label>
                  <Input
                    id="t-role"
                    maxLength={100}
                    value={testiRole}
                    onChange={(e) => setTestiRole(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="t-company">Perusahaan</Label>
                  <Input
                    id="t-company"
                    maxLength={120}
                    value={testiCompany}
                    onChange={(e) => setTestiCompany(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-6">
                <div className="w-28 space-y-1">
                  <Label htmlFor="t-order">Urutan</Label>
                  <Input
                    id="t-order"
                    type="number"
                    min={0}
                    max={999}
                    value={testiOrder}
                    onChange={(e) => setTestiOrder(Number(e.target.value))}
                  />
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={testiConsent}
                    onChange={(e) => {
                      setTestiConsent(e.target.checked);
                      if (!e.target.checked) setTestiActive(false);
                    }}
                    className="h-4 w-4"
                  />
                  <span>Persetujuan tertulis klien sudah dikonfirmasi (WAJIB)</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={testiActive}
                    disabled={!testiConsent}
                    onChange={(e) => setTestiActive(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <span>Aktifkan di beranda</span>
                </label>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="primary" isLoading={isPending}>
                  Tambah Testimoni
                </Button>
              </div>
            </FormSection>
          </form>

          <div className="space-y-2">
            {data.testimonials
              .filter((t) => t.locale === locale)
              .map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-card p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{t.authorName}</span>
                      <Badge variant={t.isActive ? "success" : "warning"}>
                        {t.isActive ? "Aktif" : "Draf"}
                      </Badge>
                      {t.consentConfirmed ? (
                        <Badge variant="secondary">Consent OK</Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {[t.authorRole, t.company].filter(Boolean).join(" · ")}
                    </p>
                    <p className="text-sm text-foreground">&ldquo;{t.quote}&rdquo;</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending || (!t.isActive && !t.consentConfirmed)}
                      onClick={() =>
                        runAction(() =>
                          adminUpsertTestimonialAction({
                            ...t,
                            isActive: !t.isActive,
                          })
                        )
                      }
                    >
                      {t.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => {
                        if (window.confirm(`Hapus/arsipkan testimoni ${t.authorName}?`)) {
                          runAction(() => adminArchiveTestimonialAction(t.id));
                        }
                      }}
                      aria-label={`Hapus testimoni ${t.authorName}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      ) : null}

      {/* TAB 6: PRODUK UNGGULAN */}
      {tab === "featured" ? (
        <FormSection
          title="Produk Unggulan Beranda"
          description="Tandai produk yang ingin ditampilkan paling depan di bagian Produk Unggulan beranda (berdasarkan urutan terkecil)."
        >
          <div className="space-y-2">
            {data.products.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {p.name}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      ({p.brand})
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {p.isFeatured
                      ? `Unggulan · Urutan ${p.featuredOrder ?? "-"}`
                      : "Reguler"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={p.isFeatured ? "primary" : "outline"}
                    disabled={isPending}
                    onClick={() =>
                      runAction(() =>
                        adminSetProductFeaturedAction({
                          productId: p.id,
                          isFeatured: !p.isFeatured,
                          featuredOrder: !p.isFeatured ? 1 : null,
                        })
                      )
                    }
                  >
                    {p.isFeatured ? "Hapus dari Unggulan" : "Jadikan Unggulan"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </FormSection>
      ) : null}
    </div>
  );
}
