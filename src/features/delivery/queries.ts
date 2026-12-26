import { createPublicClient } from "@/lib/supabase/public";
import type { DeliveryZoneGeo } from "./types";

/**
 * Mengambil seluruh zona pengantaran Jabodetabek aktif beserta koordinat perkiraan
 * menggunakan public anon client (aman untuk halaman publik /pengantaran & SSG/ISR).
 */
export async function getActiveDeliveryZonesGeo(): Promise<DeliveryZoneGeo[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("delivery_zones")
    .select(
      "id, city, district, province, base_fee, eta_days_min, eta_days_max, latitude, longitude, display_label, fee_confirmed"
    )
    .eq("is_active", true)
    .order("province", { ascending: true })
    .order("city", { ascending: true })
    .order("district", { ascending: true });

  if (error || !data) return [];

  type RawZoneRow = {
    id: string;
    city: string;
    district: string;
    province: string;
    base_fee: number | string;
    eta_days_min: number;
    eta_days_max: number;
    latitude: number | string | null;
    longitude: number | string | null;
    display_label: string | null;
    fee_confirmed?: boolean | null;
  };

  return (data as unknown as RawZoneRow[]).map((row) => ({
    id: row.id,
    city: row.city,
    district: row.district,
    province: row.province,
    baseFee: Number(row.base_fee),
    etaDaysMin: row.eta_days_min,
    etaDaysMax: row.eta_days_max,
    latitude: row.latitude !== null ? Number(row.latitude) : null,
    longitude: row.longitude !== null ? Number(row.longitude) : null,
    displayLabel: row.display_label ?? null,
    feeConfirmed: Boolean(row.fee_confirmed),
  }));
}
