import type { DeliveryZoneOption } from "@/features/orders/types";

export type DeliveryWindow = "pagi" | "siang" | "sore";

export type DeliveryZoneGeo = DeliveryZoneOption & {
  latitude: number | null;
  longitude: number | null;
  displayLabel: string | null;
};

export type CoverageStatus = "covered" | "needs_confirmation" | "outside";

export type CoverageEvaluation =
  | {
      status: "covered";
      fee: number;
      etaDaysMin: number;
      etaDaysMax: number;
      zone: DeliveryZoneGeo;
    }
  | {
      status: "needs_confirmation";
      fee: null;
      etaDaysMin: null;
      etaDaysMax: null;
      zone: null;
      matchedCity: string;
    }
  | {
      status: "outside";
      fee: null;
      etaDaysMin: null;
      etaDaysMax: null;
      zone: null;
    };

export type Coordinates = {
  latitude: number;
  longitude: number;
};

export type DeliveryPreferenceResult = {
  success: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  preferredDate?: string;
  preferredWindow?: DeliveryWindow;
};
