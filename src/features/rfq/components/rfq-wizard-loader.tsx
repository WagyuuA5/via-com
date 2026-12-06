"use client";

import dynamic from "next/dynamic";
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

const RfqWizard = dynamic(
  () => import("./rfq-wizard").then((m) => m.RfqWizard),
  {
    ssr: false,
    loading: () => (
      <div
        className="space-y-4 rounded-2xl border border-border bg-card p-6 sm:p-8"
        role="status"
        aria-live="polite"
      >
        <div className="grid grid-cols-4 gap-2">
          <div className="h-10 animate-pulse rounded-xl bg-muted" />
          <div className="h-10 animate-pulse rounded-xl bg-muted" />
          <div className="h-10 animate-pulse rounded-xl bg-muted" />
          <div className="h-10 animate-pulse rounded-xl bg-muted" />
        </div>
        <div className="h-12 w-full animate-pulse rounded-xl bg-muted" />
        <div className="h-40 w-full animate-pulse rounded-xl bg-muted" />
      </div>
    ),
  }
);

export function RfqWizardLoader(props: RfqWizardLoaderProps) {
  return <RfqWizard {...props} />;
}
