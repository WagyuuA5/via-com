"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTranslations } from "next-intl";
import { AlertTriangle, Crosshair, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_CONFIG } from "@/lib/site-config";
import { isInsideRoughJabodetabek } from "../schemas";
import type { Coordinates } from "../types";

type Props = {
  value: Coordinates | null;
  onChange: (coords: Coordinates | null) => void;
};

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: "vcom-pin-picker-marker",
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:#2563EB;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(15,23,42,0.4);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export default function PinPickerMapClient({ value, onChange }: Props) {
  const t = useTranslations("delivery");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = value?.latitude ?? SITE_CONFIG.warehouseLocation.lat;
    const initialLng = value?.longitude ?? SITE_CONFIG.warehouseLocation.lng;

    const map = L.map(containerRef.current, {
      center: [initialLat, initialLng],
      zoom: value ? 15 : 11,
      scrollWheelZoom: false,
    });

    L.tileLayer(SITE_CONFIG.osmTileUrl, {
      attribution: SITE_CONFIG.osmAttribution,
      maxZoom: 18,
    }).addTo(map);

    const placeMarker = (lat: number, lng: number) => {
      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        const marker = L.marker([lat, lng], {
          draggable: true,
          icon: createPinIcon(),
        }).addTo(map);
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onChange({
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
          });
        });
        markerRef.current = marker;
      }
    };

    if (value) {
      placeMarker(value.latitude, value.longitude);
    }

    map.on("click", (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      placeMarker(lat, lng);
      onChange({ latitude: lat, longitude: lng });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleUseMyLocation() {
    setGeoError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError(t("pinGeoDenied"));
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const map = mapRef.current;
        if (map) {
          map.setView([lat, lng], 16);
          if (markerRef.current) {
            markerRef.current.setLatLng([lat, lng]);
          } else {
            const marker = L.marker([lat, lng], {
              draggable: true,
              icon: createPinIcon(),
            }).addTo(map);
            marker.on("dragend", () => {
              const pos = marker.getLatLng();
              onChange({
                latitude: Number(pos.lat.toFixed(6)),
                longitude: Number(pos.lng.toFixed(6)),
              });
            });
            markerRef.current = marker;
          }
        }
        onChange({ latitude: lat, longitude: lng });
        setLocating(false);
      },
      () => {
        setGeoError(t("pinGeoDenied"));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleClear() {
    if (markerRef.current && mapRef.current) {
      mapRef.current.removeLayer(markerRef.current);
      markerRef.current = null;
    }
    setGeoError(null);
    onChange(null);
  }

  const isOutside =
    value !== null &&
    !isInsideRoughJabodetabek(value.latitude, value.longitude);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleUseMyLocation}
          disabled={locating}
        >
          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{locating ? t("pinLocating") : t("pinUseMyLocation")}</span>
        </Button>

        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClear}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("pinClear")}</span>
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-border">
        <div
          ref={containerRef}
          className="h-[240px] w-full z-0"
          aria-label={t("pinTitle")}
        />
      </div>

      {value ? (
        <p className="text-xs text-muted-foreground tabular-nums">
          {t("pinSelected", {
            lat: value.latitude.toFixed(5),
            lng: value.longitude.toFixed(5),
          })}
        </p>
      ) : null}

      {isOutside ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t("pinOutsideWarning")}</span>
        </div>
      ) : null}

      {geoError ? (
        <p role="alert" className="text-xs text-danger">
          {geoError}
        </p>
      ) : null}
    </div>
  );
}
