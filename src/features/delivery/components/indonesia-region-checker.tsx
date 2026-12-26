"use client";

import { useEffect, useMemo, useState } from "react";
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

type ProvinceChunk = {
  r: Array<[string, string]>; // [code, regencyName]
  d: Array<[string, string]>; // [code, districtName]
};

/**
 * Pencarian Wilayah Pengantaran Seluruh Indonesia (38 Provinsi, 514 Kab/Kota, 7.285 Kecamatan).
 * - Autocomplete cepat + pemilih bertingkat Provinsi -> Kab/Kota -> Kecamatan (dimuat malas per provinsi)
 * - Opsi alamat manual penuh bila tidak ditemukan
 * - TIDAK menampilkan ongkir otomatis atau estimasi angka di mana pun.
 */
export function IndonesiaRegionChecker() {
  const locale = useLocale();
  const isEn = locale === "en";
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<RegionSuggestion | null>(null);
  const [manualMode, setManualMode] = useState(false);

  // Pemilih bertingkat lengkap (Provinsi -> Kab/Kota -> Kecamatan) dari /data/wilayah/<prov>.json
  const [provCode, setProvCode] = useState("");
  const [regCode, setRegCode] = useState("");
  const [distCode, setDistCode] = useState("");
  const [chunk, setChunk] = useState<ProvinceChunk | null>(null);
  const [loadingChunk, setLoadingChunk] = useState(false);
  const [chunkError, setChunkError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!provCode) {
      setChunk(null);
      setRegCode("");
      setDistCode("");
      setChunkError(null);
      return;
    }
    let cancelled = false;
    setLoadingChunk(true);
    setChunkError(null);
    setRegCode("");
    setDistCode("");
    fetch(`/data/wilayah/${provCode}.json`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const text = await res.text();
        if (!text.trim()) {
          throw new Error("EMPTY_RESPONSE");
        }
        const parsed = JSON.parse(text) as ProvinceChunk;
        if (!parsed || !Array.isArray(parsed.r) || !Array.isArray(parsed.d)) {
          throw new Error("INVALID_SHAPE");
        }
        return parsed;
      })
      .then((data) => {
        if (!cancelled) {
          setChunk(data);
          setLoadingChunk(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setChunk(null);
          setLoadingChunk(false);
          setChunkError(
            isEn
              ? "Failed to load city & district list. Please retry or use manual address."
              : "Gagal memuat daftar kab/kota & kecamatan. Silakan coba lagi atau gunakan alamat manual."
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [provCode, reloadNonce, isEn]);

  const districtsForRegency = useMemo(() => {
    if (!chunk || !regCode) return [];
    const prefix = `${regCode}.`;
    return chunk.d.filter(([code]) => code.startsWith(prefix));
  }, [chunk, regCode]);

  const selectedProvince = useMemo(
    () => INDONESIA_PROVINCES.find((p) => p.code === provCode) ?? null,
    [provCode]
  );

  const selectedRegencyName = useMemo(
    () => chunk?.r.find(([c]) => c === regCode)?.[1] ?? "",
    [chunk, regCode]
  );

  const selectedDistrictName = useMemo(
    () => districtsForRegency.find(([c]) => c === distCode)?.[1] ?? "",
    [districtsForRegency, distCode]
  );

  const cascadeLabel = useMemo(() => {
    if (!selectedProvince) return null;
    const parts = [selectedDistrictName, selectedRegencyName, selectedProvince.name].filter(Boolean);
    return parts.join(", ");
  }, [selectedDistrictName, selectedRegencyName, selectedProvince]);

  const suggestions = useMemo(() => searchIndonesiaRegions(query, 8), [query]);
  const activeLabel = selected?.label ?? cascadeLabel;

  return (
    <Card className="vcom-elev-1 border-border/80">
      <CardHeader className="space-y-1.5">
        <CardTitle className="text-lg">
          {isEn
            ? "Check Indonesia-Wide Delivery Coverage"
            : "Cek Wilayah Pengantaran Seluruh Indonesia"}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {isEn
            ? "Search or pick your province, city/regency, and district below. Shipping fees are quoted manually by our admin after checkout — no automatic estimates — and you can approve, appeal (up to 3×), or cancel before paying."
            : "Cari atau pilih provinsi, kabupaten/kota, dan kecamatan tujuan Anda. Ongkir dihitung manual oleh admin setelah pesanan masuk (tanpa estimasi otomatis) dan dapat Anda setujui, ajukan banding (maks. 3×), atau batalkan sebelum membayar."}
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* 1. Pencarian cepat */}
        <div className="space-y-1.5">
          <Label htmlFor="region-search-input">
            {isEn ? "Quick Search (City or Province)" : "Pencarian Cepat (Kota atau Provinsi)"}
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
                ? "Region not in quick suggestions? Use the province, city/regency, and district selector below or enter your full manual address directly at checkout."
                : "Wilayah belum muncul di saran cepat? Gunakan pemilih provinsi, kabupaten/kota, dan kecamatan di bawah atau tulis alamat manual lengkap saat checkout."}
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

        {/* 2. Pemilih lengkap Provinsi -> Kab/Kota -> Kecamatan */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="region-prov-select">
              {isEn ? "Province" : "Provinsi"}
            </Label>
            <select
              id="region-prov-select"
              value={provCode}
              onChange={(e) => {
                setProvCode(e.target.value);
                setSelected(null);
              }}
              className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <option value="">{isEn ? "Select province..." : "Pilih provinsi..."}</option>
              {INDONESIA_PROVINCES.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="region-reg-select">
              {isEn ? "City / Regency" : "Kabupaten / Kota"}
            </Label>
            <select
              id="region-reg-select"
              value={regCode}
              disabled={!provCode || loadingChunk || !chunk}
              onChange={(e) => {
                setRegCode(e.target.value);
                setDistCode("");
                setSelected(null);
              }}
              className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <option value="">
                {loadingChunk
                  ? isEn
                    ? "Loading..."
                    : "Memuat..."
                  : isEn
                    ? "Select city/regency..."
                    : "Pilih kab/kota..."}
              </option>
              {(chunk?.r ?? []).map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="region-dist-select">
              {isEn ? "District" : "Kecamatan"}
            </Label>
            <select
              id="region-dist-select"
              value={distCode}
              disabled={!regCode || districtsForRegency.length === 0}
              onChange={(e) => {
                setDistCode(e.target.value);
                setSelected(null);
              }}
              className="flex h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <option value="">{isEn ? "Select district..." : "Pilih kecamatan..."}</option>
              {districtsForRegency.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {chunkError ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive-subtle/40 p-3.5 text-xs text-destructive space-y-2"
          >
            <p className="font-medium">{chunkError}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReloadNonce((n) => n + 1)}
              >
                {isEn ? "Try Again" : "Coba Lagi"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setChunkError(null);
                  setManualMode(true);
                }}
              >
                {isEn ? "Enter Manual Address" : "Isi Alamat Manual"}
              </Button>
            </div>
          </div>
        ) : null}

        {activeLabel || manualMode ? (
          <div className="vcom-fade-up rounded-xl border border-primary/25 bg-surface-subtle/60 p-4 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {activeLabel
                    ? isEn
                      ? `Delivery available to ${activeLabel}`
                      : `Pengantaran tersedia ke ${activeLabel}`
                    : isEn
                      ? "Nationwide manual address supported across Indonesia"
                      : "Alamat manual seluruh Indonesia didukung"}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {isEn
                    ? "Shipping fee will be calculated manually by Via Computama admin based on package weight, insurance, and courier options. Payment timer (24h) only starts after you approve the quoted shipping fee."
                    : "Ongkir akan dihitung manual oleh admin Via Computama berdasarkan berat unit, asuransi, dan opsi kurir. Batas waktu bayar (24 jam) baru dimulai setelah Anda menyetujui ongkir."}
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
            ? `Covering all ${INDONESIA_PROVINCES.length} official provinces of Indonesia.`
            : `Mencakup seluruh ${INDONESIA_PROVINCES.length} provinsi resmi di Indonesia.`}
        </p>
      </CardContent>
    </Card>
  );
}
