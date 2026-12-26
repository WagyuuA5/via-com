"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { SITE_CONFIG } from "@/lib/site-config";

type Props = {
  latitude: number | null;
  longitude: number | null;
  onChange: (coords: { lat: number; lng: number }) => void;
};

// Pusat awal sekitar Tangerang (hanya tampilan peta pemilih; tidak disimpan sebelum admin klik/geser pin)
const DEFAULT_PICKER_CENTER: [number, number] = [-6.23, 106.71];

export default function OfficeCoordPicker({
  latitude,
  longitude,
  onChange,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initial: [number, number] =
      latitude !== null && longitude !== null
        ? [latitude, longitude]
        : DEFAULT_PICKER_CENTER;

    const map = L.map(containerRef.current, {
      center: initial,
      zoom: 14,
    });
    mapRef.current = map;

    L.tileLayer(SITE_CONFIG.osmTileUrl, {
      attribution: SITE_CONFIG.osmAttribution,
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: "vcom-admin-pin",
      html: `<div style="width:24px;height:24px;border-radius:9999px;background:#2563EB;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });

    const placeMarker = (lat: number, lng: number) => {
      if (!markerRef.current) {
        const m = L.marker([lat, lng], {
          draggable: true,
          icon: pinIcon,
        }).addTo(map);
        m.on("dragend", () => {
          const pos = m.getLatLng();
          onChangeRef.current({
            lat: Number(pos.lat.toFixed(6)),
            lng: Number(pos.lng.toFixed(6)),
          });
        });
        markerRef.current = m;
      } else {
        markerRef.current.setLatLng([lat, lng]);
      }
    };

    if (latitude !== null && longitude !== null) {
      placeMarker(latitude, longitude);
    }

    map.on("click", (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      placeMarker(lat, lng);
      onChangeRef.current({ lat, lng });
    });

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={containerRef}
      className="h-[280px] w-full rounded-xl border border-border z-0"
      aria-label="Pemilih koordinat kantor"
    />
  );
}
