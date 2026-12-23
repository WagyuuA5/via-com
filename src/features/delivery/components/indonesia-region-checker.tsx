"use client";

import { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { CheckCircle2, MapPin, Search } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  INDONESIA_PROVINCES,
  searchIndonesiaRegions,
  type RegionSuggestion,
} from "@/lib/indonesia-regions";

/**
 * Pencarian Wilayah Pengantaran Seluruh Indonesia (38 Provinsi, Kepmendagri terbaru).
 * - Autocomplete cepat + opsi alamat manual penuh bila tidak ditemukan
 * - TIDAK menampilkan ongkir otomatis atau estimasi angka di mana pun;
 *   ongkir dihitung manual oleh admin dengan dukungan banding maks. 3x.
 */
export function IndonesiaRegionChecker() {
  const locale = useLocale();
  const isEn = locale === "en";
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<RegionSuggestion | null>(null);
  const [manualMode, setManualMode] = useState(false);

  const suggestions = useMemo(() => searchIndonesiaRegions(query, 8), [query]);

  return (
    <Card className="vcom-elev-1 border-border/80">
      <CardHeader className="space-y-1.5">
        <CardTitle className="text-lg">
          {isEn
            ? "Check Indonesia-Wide Delivery Coverage (38 Provinces)"
            : "Cek Wilayah Pengantaran Seluruh Indonesia (38 Provinsi)"}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {isEn
            ? "Search your city or province below. Shipping fees are quoted manually by our admin after checkout — no automatic estimates — and you can approve, appeal (up to 3×), or cancel before paying."
            : "Cari kota/kabupaten atau provinsi tujuan Anda. Ongkir dihitung manual oleh admin setelah pesanan masuk (tanpa estimasi otomatis) dan dapat Anda setujui, ajukan banding (maks. 3×), atau batalkan sebelum membayar."}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="region-search-input">
            {isEn ? "City, Regency, or Province" : "Kota, Kabupaten, atau Provinsi"}
          </Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="region-search-input"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(null);
                setManualMode(false);
              }}
              placeholder={
                isEn
                  ? "Type e.g. Tangerang, Surabaya, Medan, Makassar, Sorong..."
                  : "Ketik mis. Tangerang, Surabaya, Medan, Makassar, Sorong..."
              }
              className="pl-10"
            />
          </div>

          {query.trim().length >= 2 && !selected && suggestions.length > 0 ? (
            <ul
              role="listbox"
              aria-label={isEn ? "Region suggestions" : "Saran wilayah"}
              className="mt-1 max-h-56 overflow-y-auto rounded-xl border border-border bg-background p-1 shadow-sm"
            >
              {suggestions.map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(item);
                      setQuery(item.label);
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-foreground hover:bg-surface-subtle hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {query.trim().length >= 2 && !selected && suggestions.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface-muted/60 p-3 text-xs text-muted-foreground">
              {isEn
                ? "Region not listed in quick suggestions? No problem — we ship nationwide across all 38 Indonesian provinces. You can type your full manual address (street, RT/RW, village, district, city, province, postal code, landmark) directly at checkout."
                : "Kecamatan atau kota tidak muncul di daftar cepat? Tenang — kami melayani pengantaran ke seluruh 38 provinsi Indonesia. Anda dapat menulis alamat manual lengkap (jalan, nomor, RT/RW, kelurahan, kecamatan, kota, provinsi, kode pos, patokan) langsung saat checkout."}
              <div className="mt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setManualMode(true)}
                >
                  {isEn ? "Use Manual Address Flow" : "Lanjut dengan Alamat Manual"}
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        {selected || manualMode ? (
          <div className="vcom-fade-up rounded-xl border border-primary/25 bg-surface-subtle/60 p-4 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {selected
                    ? isEn
                      ? `Delivery available to ${selected.label}`
                      : `Pengantaran tersedia ke ${selected.label}`
                    : isEn
                      ? "Nationwide manual address supported (all 38 provinces)"
                      : "Alamat manual seluruh 38 provinsi Indonesia didukung"}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {isEn
                    ? "Shipping fee will be calculated manually by Via Computer admin based on package weight, insurance, and courier options. Payment timer (24h) only starts after you approve the quoted shipping fee."
                    : "Ongkir akan dihitung manual oleh admin Via Computer berdasarkan berat unit, asuransi, dan opsi kurir. Batas waktu bayar (24 jam) baru dimulai setelah Anda menyetujui ongkir."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pl-7">
              <Button variant="primary" size="sm" asChild>
                <Link href="/beli">
                  {isEn ? "Browse Devices to Buy" : "Lihat Katalog Beli"}
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/penawaran">
                  {isEn ? "Request Corporate Rental Quote" : "Minta Penawaran Sewa"}
                </Link>
              </Button>
            </div>
          </div>
        ) : null}

        <p className="text-xs text-muted-foreground">
          {isEn
            ? `Covering all ${INDONESIA_PROVINCES.length} official provinces of Indonesia (Kepmendagri dataset).`
            : `Mencakup seluruh ${INDONESIA_PROVINCES.length} provinsi resmi di Indonesia (data wilayah Kepmendagri).`}
        </p>
      </CardContent>
    </Card>
  );
}
