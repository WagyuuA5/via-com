import { describe, expect, it } from "vitest";
import { DEFAULT_OPERATING_HOURS } from "../operating-hours";
import {
  REAL_STORE_PROFILE,
  buildGoogleMapsDirectionsUrl,
  buildLocalBusinessJsonLd,
  buildOpenStreetMapUrl,
  formatTelHref,
} from "../store-profile";

describe("store-profile (Phase 12 Part 2)", () => {
  it("formats tel: href cleanly from display phone", () => {
    expect(formatTelHref("+62 857-1111-7108")).toBe("tel:+6285711117108");
    expect(formatTelHref("0857-1111-7108")).toBe("tel:+6285711117108");
  });

  it("builds free Google Maps and OpenStreetMap links with and without coordinates", () => {
    const gmapsAddr = buildGoogleMapsDirectionsUrl(
      REAL_STORE_PROFILE.fullAddress
    );
    expect(gmapsAddr).toContain("https://www.google.com/maps/search/?api=1&query=");
    expect(gmapsAddr).toContain("Jl.%20Inpres%20XI");
    expect(gmapsAddr).not.toContain("key=");

    const gmapsCoords = buildGoogleMapsDirectionsUrl(
      REAL_STORE_PROFILE.fullAddress,
      { lat: -6.2345, lng: 106.7123 }
    );
    expect(gmapsCoords).toBe(
      "https://www.google.com/maps/search/?api=1&query=-6.2345%2C106.7123"
    );

    expect(buildOpenStreetMapUrl(REAL_STORE_PROFILE.fullAddress)).toContain(
      "https://www.openstreetmap.org/search?query="
    );
    expect(
      buildOpenStreetMapUrl(REAL_STORE_PROFILE.fullAddress, {
        lat: -6.2345,
        lng: 106.7123,
      })
    ).toContain("mlat=-6.234500&mlon=106.712300");
  });

  it("builds LocalBusiness JSON-LD with real store values and omits geo when coordinates are empty", () => {
    const ldNoGeo = buildLocalBusinessJsonLd({
      name: REAL_STORE_PROFILE.brandName,
      url: "https://v-com.id",
      email: REAL_STORE_PROFILE.email,
      phoneDisplay: REAL_STORE_PROFILE.phoneDisplay,
      operatingHoursSchedule: DEFAULT_OPERATING_HOURS,
      areaServed: ["Kota Tangerang", "Kota Tangerang Selatan"],
      coords: null,
    });

    expect(ldNoGeo["@type"]).toBe("LocalBusiness");
    expect(ldNoGeo.name).toBe("Via Computama");
    expect(ldNoGeo.email).toBe("viacomputertangerang@gmail.com");
    expect(ldNoGeo.telephone).toBe("+6285711117108");
    expect(ldNoGeo.address).toEqual({
      "@type": "PostalAddress",
      streetAddress: "Jl. Inpres XI No. 54, RT 05/RW 08",
      addressLocality: "Kota Tangerang",
      addressRegion: "Banten",
      postalCode: "15154",
      addressCountry: "ID",
    });
    expect(ldNoGeo.openingHours).toEqual(["Mo-Fr 08:30-17:30"]);
    expect(ldNoGeo.geo).toBeUndefined();
    expect(ldNoGeo.aggregateRating).toBeUndefined();

    const ldWithGeo = buildLocalBusinessJsonLd({
      name: REAL_STORE_PROFILE.brandName,
      url: "https://v-com.id",
      email: REAL_STORE_PROFILE.email,
      phoneDisplay: REAL_STORE_PROFILE.phoneDisplay,
      operatingHoursSchedule: DEFAULT_OPERATING_HOURS,
      areaServed: ["Kota Tangerang"],
      coords: { lat: -6.2345, lng: 106.7123 },
    });
    expect(ldWithGeo.geo).toEqual({
      "@type": "GeoCoordinates",
      latitude: -6.2345,
      longitude: 106.7123,
    });
  });
});
