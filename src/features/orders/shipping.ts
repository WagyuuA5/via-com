import type { DeliveryZoneOption, ShippingQuote } from "./types";

/**
 * Fungsi perhitungan ongkir Jabodetabek sederhana & terisolasi.
 * Fase 6 akan memperluas modul ini dengan peta & perhitungan jarak lanjutan.
 */
export function getShippingQuote(
  city: string,
  district: string,
  zones: DeliveryZoneOption[]
): ShippingQuote {
  const normCity = city.trim().toLowerCase();
  const normDistrict = district.trim().toLowerCase();

  if (!normCity || !normDistrict) {
    return {
      supported: false,
      fee: null,
      etaDaysMin: null,
      etaDaysMax: null,
      zone: null,
    };
  }

  const matched = zones.find(
    (z) =>
      z.city.trim().toLowerCase() === normCity &&
      z.district.trim().toLowerCase() === normDistrict
  );

  if (!matched || matched.feeConfirmed === false) {
    return {
      supported: false,
      fee: null,
      etaDaysMin: null,
      etaDaysMax: null,
      zone: null,
    };
  }

  return {
    supported: true,
    fee: matched.baseFee,
    etaDaysMin: matched.etaDaysMin,
    etaDaysMax: matched.etaDaysMax,
    zone: matched,
  };
}
