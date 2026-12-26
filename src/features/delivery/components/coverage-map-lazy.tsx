"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Map as MapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah } from "@/features/catalog/utils";
import type { DeliveryZoneGeo } from "../types";

const CoverageMapClient = dynamic(() => import("./coverage-map-client"), {
  ssr: false,
  loading: () => (
    <Skeleton className="h-[360px] w-full rounded-2xl sm:h-[440px]" />
  ),
});

type Props = {
  zones: DeliveryZoneGeo[];
};

export function CoverageMapLazy({ zones }: Props) {
  const locale = useLocale();
  const t = useTranslations("delivery");
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [shouldRenderMap, setShouldRenderMap] = useState(false);

  const activateMap = () => setShouldRenderMap(true);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || shouldRenderMap) return;

    if (typeof IntersectionObserver === "undefined") {
      setShouldRenderMap(true);
      return;
    }

    let timerId: ReturnType<typeof setTimeout> | null = null;
    let isIntersecting = false;

    const scheduleAfterScrollIdle = () => {
      if (timerId !== null) clearTimeout(timerId);
      timerId = setTimeout(() => {
        if (isIntersecting) {
          setShouldRenderMap(true);
        }
      }, 320);
    };

    const onScroll = () => {
      if (isIntersecting) {
        scheduleAfterScrollIdle();
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isIntersecting = entries.some((entry) => entry.isIntersecting);
        if (isIntersecting) {
          scheduleAfterScrollIdle();
        } else if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
      },
      { rootMargin: "120px" }
    );

    observer.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [shouldRenderMap]);

  return (
    <Card className="border-border/80 shadow-xs">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <MapIcon className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>{t("mapTitle")}</span>
          </CardTitle>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-3 w-3 rounded-full bg-primary"
                aria-hidden="true"
              />
              {t("mapLegendWarehouse")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-3 w-3 rounded-full bg-emerald-600"
                aria-hidden="true"
              />
              {t("mapLegendZone")}
            </span>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{t("mapSubtitle")}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          ref={hostRef}
          tabIndex={shouldRenderMap ? -1 : 0}
          onFocus={() => {
            if (!shouldRenderMap) activateMap();
          }}
          className="relative h-[360px] w-full overflow-hidden rounded-2xl sm:h-[440px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {shouldRenderMap ? (
            <CoverageMapClient zones={zones} />
          ) : (
            <div className="relative h-full w-full">
              <Skeleton className="h-full w-full rounded-2xl" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  data-map-activate=""
                  onClick={activateMap}
                >
                  <MapIcon className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {locale === "en"
                      ? "Load interactive map"
                      : "Aktifkan peta interaktif"}
                  </span>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Alternatif teks ramah pembaca layar & no-JS */}
        <details className="rounded-xl border border-border bg-muted/30 p-3.5 text-sm">
          <summary className="cursor-pointer font-medium text-foreground">
            {t("mapTextAlternativeTitle")} ({zones.length})
          </summary>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {t("mapTextAlternativeDesc")}
          </p>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {zones.map((z) => (
              <li
                key={z.id}
                className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-medium text-foreground">{z.district}</p>
                  <p className="text-muted-foreground">{z.city}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-primary tabular-nums">
                    {formatRupiah(z.baseFee)}
                  </p>
                  <p className="text-muted-foreground">
                    {z.etaDaysMin === z.etaDaysMax
                      ? `${z.etaDaysMin} hari`
                      : `${z.etaDaysMin}–${z.etaDaysMax} hari`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </details>
      </CardContent>
    </Card>
  );
}
