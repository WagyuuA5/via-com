"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTranslations } from "next-intl";
import { Hand, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/features/catalog/utils";
import { SITE_CONFIG } from "@/lib/site-config";
import type { DeliveryZoneGeo } from "../types";

type Props = {
  zones: DeliveryZoneGeo[];
};

function createWarehouseIcon(): L.DivIcon {
  return L.divIcon({
    className: "vcom-map-warehouse-pin",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(15,23,42,0.35);color:#FFFFFF;font-weight:700;font-size:12px;">V</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });
}

function createZoneIcon(): L.DivIcon {
  return L.divIcon({
    className: "vcom-map-zone-pin",
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:#059669;border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,0.3);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    popupAnchor: [0, -8],
  });
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export default function CoverageMapClient({ zones }: Props) {
  const t = useTranslations("delivery");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [interactive, setInteractive] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [
        SITE_CONFIG.warehouseLocation.lat,
        SITE_CONFIG.warehouseLocation.lng,
      ],
      zoom: 11,
      dragging: false,
      touchZoom: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: true,
      zoomControl: true,
    });

    L.tileLayer(SITE_CONFIG.osmTileUrl, {
      attribution: SITE_CONFIG.osmAttribution,
      maxZoom: 18,
    }).addTo(map);

    const boundsPoints: L.LatLngExpression[] = [
      [SITE_CONFIG.warehouseLocation.lat, SITE_CONFIG.warehouseLocation.lng],
    ];

    // Marker Gudang Via Computama
    L.marker(
      [SITE_CONFIG.warehouseLocation.lat, SITE_CONFIG.warehouseLocation.lng],
      { icon: createWarehouseIcon(), title: SITE_CONFIG.warehouseLocation.name }
    )
      .addTo(map)
      .bindPopup(
        `<div style="font-size:13px;line-height:1.4;"><strong>${escapeHtml(
          SITE_CONFIG.warehouseLocation.name
        )}</strong><br/><span>${escapeHtml(
          SITE_CONFIG.warehouseLocation.address
        )}</span></div>`
      );

    // Marker seluruh zona Jabodetabek aktif yang memiliki koordinat
    const zoneIcon = createZoneIcon();
    for (const z of zones) {
      if (z.latitude === null || z.longitude === null) continue;
      boundsPoints.push([z.latitude, z.longitude]);
      const etaText =
        z.etaDaysMin === z.etaDaysMax
          ? `${z.etaDaysMin} hari kerja`
          : `${z.etaDaysMin}–${z.etaDaysMax} hari kerja`;
      L.marker([z.latitude, z.longitude], {
        icon: zoneIcon,
        title: `${z.district}, ${z.city}`,
      })
        .addTo(map)
        .bindPopup(
          `<div style="font-size:13px;line-height:1.45;"><strong>${escapeHtml(
            z.district
          )}</strong><br/><span style="color:#475569;">${escapeHtml(
            z.city
          )}</span><br/>Ongkir: <strong>${escapeHtml(
            formatRupiah(z.baseFee)
          )}</strong><br/>Estimasi: ${escapeHtml(etaText)}</div>`
        );
    }

    if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), {
        padding: [28, 28],
        maxZoom: 12,
      });
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [zones]);

  function enableInteraction() {
    const map = mapRef.current;
    if (!map) return;
    map.dragging.enable();
    map.touchZoom.enable();
    map.scrollWheelZoom.enable();
    map.doubleClickZoom.enable();
    setInteractive(true);
  }

  function resetView() {
    const map = mapRef.current;
    if (!map) return;
    map.setView(
      [SITE_CONFIG.warehouseLocation.lat, SITE_CONFIG.warehouseLocation.lng],
      11
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border">
      <div
        ref={containerRef}
        className="h-[360px] w-full sm:h-[440px] z-0"
        aria-label={t("mapTitle")}
      />

      {!interactive ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center bg-gradient-to-t from-slate-900/25 via-transparent to-transparent p-4">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={enableInteraction}
            className="pointer-events-auto shadow-md"
          >
            <Hand className="h-4 w-4" aria-hidden="true" />
            <span>{t("mapActivateBtn")}</span>
          </Button>
        </div>
      ) : (
        <div className="absolute right-3 bottom-7 z-10 flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={resetView}
            className="bg-surface/95 shadow-sm"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("mapResetBtn")}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
