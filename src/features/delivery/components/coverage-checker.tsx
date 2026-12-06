"use client";

import { useMemo, useState } from "react";
import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  MapPin,
  MessageCircle,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah } from "@/features/catalog/utils";
import type { DeliveryZoneGeo } from "../types";
import { buildDeliveryWhatsAppUrl, evaluateCoverage } from "../utils";

const OUTSIDE_PROVINCE = "__outside__";
const OTHER_DISTRICT = "__other_district__";

type Props = {
  zones: DeliveryZoneGeo[];
  whatsappNumber?: string;
};

export function CoverageChecker({ zones, whatsappNumber }: Props) {
  const t = useTranslations("delivery");

  const provinces = useMemo(() => {
    const set = new Set<string>();
    for (const z of zones) set.add(z.province);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [zones]);

  const [selectedProvince, setSelectedProvince] = useState<string>(
    provinces[0] ?? ""
  );

  const citiesForProvince = useMemo(() => {
    if (!selectedProvince || selectedProvince === OUTSIDE_PROVINCE) return [];
    const set = new Set<string>();
    for (const z of zones) {
      if (z.province === selectedProvince) set.add(z.city);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [zones, selectedProvince]);

  const [selectedCity, setSelectedCity] = useState<string>(
    citiesForProvince[0] ?? ""
  );

  const districtsForCity = useMemo(() => {
    if (!selectedCity) return [];
    return zones
      .filter(
        (z) => z.province === selectedProvince && z.city === selectedCity
      )
      .map((z) => z.district)
      .sort((a, b) => a.localeCompare(b, "id"));
  }, [zones, selectedProvince, selectedCity]);

  const [selectedDistrict, setSelectedDistrict] = useState<string>(
    districtsForCity[0] ?? ""
  );
  const [customLocation, setCustomLocation] = useState<string>("");

  function handleProvinceChange(nextProvince: string) {
    setSelectedProvince(nextProvince);
    if (nextProvince === OUTSIDE_PROVINCE) {
      setSelectedCity("");
      setSelectedDistrict("");
      return;
    }
    const nextCities = Array.from(
      new Set(zones.filter((z) => z.province === nextProvince).map((z) => z.city))
    ).sort((a, b) => a.localeCompare(b, "id"));
    const firstCity = nextCities[0] ?? "";
    setSelectedCity(firstCity);
    const nextDistricts = zones
      .filter((z) => z.province === nextProvince && z.city === firstCity)
      .map((z) => z.district)
      .sort((a, b) => a.localeCompare(b, "id"));
    setSelectedDistrict(nextDistricts[0] ?? "");
  }

  function handleCityChange(nextCity: string) {
    setSelectedCity(nextCity);
    const nextDistricts = zones
      .filter((z) => z.province === selectedProvince && z.city === nextCity)
      .map((z) => z.district)
      .sort((a, b) => a.localeCompare(b, "id"));
    setSelectedDistrict(nextDistricts[0] ?? "");
  }

  const evaluation = useMemo(() => {
    if (selectedProvince === OUTSIDE_PROVINCE) {
      return evaluateCoverage(customLocation || "Luar Jabodetabek", "", zones);
    }
    if (selectedDistrict === OTHER_DISTRICT) {
      return evaluateCoverage(selectedCity, customLocation, zones);
    }
    return evaluateCoverage(selectedCity, selectedDistrict, zones);
  }, [selectedProvince, selectedCity, selectedDistrict, customLocation, zones]);

  const locationDisplay = useMemo(() => {
    if (selectedProvince === OUTSIDE_PROVINCE) {
      return customLocation.trim() || "Di luar Jabodetabek";
    }
    if (selectedDistrict === OTHER_DISTRICT) {
      return customLocation.trim()
        ? `${customLocation.trim()}, ${selectedCity}`
        : selectedCity;
    }
    return [selectedDistrict, selectedCity, selectedProvince]
      .filter(Boolean)
      .join(", ");
  }, [selectedProvince, selectedCity, selectedDistrict, customLocation]);

  const waUrl = buildDeliveryWhatsAppUrl(
    t("waConfirmMessage", { location: locationDisplay || "Jabodetabek" }),
    whatsappNumber
  );

  return (
    <Card className="border-border/80 shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
          <MapPin className="h-5 w-5 text-primary" aria-hidden="true" />
          <span>{t("checkerTitle")}</span>
        </CardTitle>
        <p className="text-sm text-muted-foreground">{t("checkerSubtitle")}</p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="coverage-province">{t("provinceLabel")}</Label>
            <select
              id="coverage-province"
              value={selectedProvince}
              onChange={(e) => handleProvinceChange(e.target.value)}
              className="flex h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {provinces.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
              <option value={OUTSIDE_PROVINCE}>
                Provinsi lain (di luar Jabodetabek)
              </option>
            </select>
          </div>

          {selectedProvince !== OUTSIDE_PROVINCE ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="coverage-city">{t("cityLabel")}</Label>
                <select
                  id="coverage-city"
                  value={selectedCity}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="flex h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {citiesForProvince.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="coverage-district">{t("districtLabel")}</Label>
                <select
                  id="coverage-district"
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="flex h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {districtsForCity.map((dist) => (
                    <option key={dist} value={dist}>
                      {dist}
                    </option>
                  ))}
                  <option value={OTHER_DISTRICT}>
                    {t("customLocationOption")}
                  </option>
                </select>
              </div>
            </>
          ) : (
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="coverage-custom-outside">{t("cityLabel")}</Label>
              <Input
                id="coverage-custom-outside"
                value={customLocation}
                onChange={(e) => setCustomLocation(e.target.value)}
                placeholder={t("customCityPlaceholder")}
              />
            </div>
          )}
        </div>

        {selectedProvince !== OUTSIDE_PROVINCE &&
        selectedDistrict === OTHER_DISTRICT ? (
          <div className="space-y-1.5">
            <Label htmlFor="coverage-custom-district">
              {t("districtLabel")}
            </Label>
            <Input
              id="coverage-custom-district"
              value={customLocation}
              onChange={(e) => setCustomLocation(e.target.value)}
              placeholder={t("customCityPlaceholder")}
            />
          </div>
        ) : null}

        {/* Hasil evaluasi jangkauan (aria-live untuk aksesibilitas) */}
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-border bg-muted/40 p-4 sm:p-5"
        >
          {evaluation.status === "covered" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className="h-5 w-5 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-foreground">
                    {evaluation.zone.district}, {evaluation.zone.city}
                  </span>
                </div>
                <Badge variant="success">{t("statusCovered")}</Badge>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-surface p-3.5">
                  <p className="text-xs text-muted-foreground">
                    {t("coveredFeeLabel")}
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-primary tabular-nums">
                    {formatRupiah(evaluation.fee)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3.5">
                  <p className="text-xs text-muted-foreground">
                    {t("coveredEtaLabel")}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-lg font-bold text-foreground">
                    <Clock
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>
                      {evaluation.etaDaysMin === evaluation.etaDaysMax
                        ? t("etaDaysSingle", { min: evaluation.etaDaysMin })
                        : t("etaDaysRange", {
                            min: evaluation.etaDaysMin,
                            max: evaluation.etaDaysMax,
                          })}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Button variant="primary" size="md" asChild>
                  <Link href="/penawaran">{t("ctaStartRental")}</Link>
                </Button>
                <Button variant="outline" size="md" asChild>
                  <Link href="/beli">{t("ctaShopNow")}</Link>
                </Button>
              </div>
            </div>
          ) : evaluation.status === "needs_confirmation" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <HelpCircle
                    className="h-5 w-5 text-amber-600"
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-foreground">
                    {locationDisplay}
                  </span>
                </div>
                <Badge variant="warning">{t("statusNeedsConfirmation")}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {t("needsConfirmationDesc")}
              </p>
              <div className="flex flex-wrap gap-2.5">
                {waUrl ? (
                  <Button variant="primary" size="md" asChild>
                    <a href={waUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircle
                        className="h-4 w-4"
                        aria-hidden="true"
                      />
                      <span>{t("ctaWhatsAppConfirm")}</span>
                    </a>
                  </Button>
                ) : null}
                <Button variant="outline" size="md" asChild>
                  <Link href="/penawaran">{t("ctaStartRental")}</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Truck
                    className="h-5 w-5 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-foreground">
                    {locationDisplay}
                  </span>
                </div>
                <Badge variant="outline">{t("statusOutside")}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {t("outsideDesc")}
              </p>
              <div className="flex flex-wrap gap-2.5">
                {waUrl ? (
                  <Button variant="primary" size="md" asChild>
                    <a href={waUrl} target="_blank" rel="noopener noreferrer">
                      <MessageCircle
                        className="h-4 w-4"
                        aria-hidden="true"
                      />
                      <span>{t("ctaWhatsAppConfirm")}</span>
                    </a>
                  </Button>
                ) : null}
                <Button variant="outline" size="md" asChild>
                  <Link href="/penawaran">{t("ctaStartRental")}</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
