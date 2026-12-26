"use client";

import { RfqWizard } from "./rfq-wizard";
import type { RfqRentalProductOption } from "../types";

export type RfqWizardLoaderProps = {
  products: RfqRentalProductOption[];
  cities: string[];
  initialProductSlug?: string;
  isAuthenticated: boolean;
  whatsappNumber?: string;
  prefill?: {
    companyName?: string | null;
    contactName?: string | null;
    contactEmail?: string | null;
    contactPhone?: string | null;
  };
};

export function RfqWizardLoader(props: RfqWizardLoaderProps) {
  return <RfqWizard {...props} />;
}
