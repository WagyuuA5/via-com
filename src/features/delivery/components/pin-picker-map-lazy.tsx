"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Coordinates } from "../types";

const PinPickerMapClient = dynamic(() => import("./pin-picker-map-client"), {
  ssr: false,
  loading: () => <Skeleton className="h-[240px] w-full rounded-xl" />,
});

type Props = {
  value: Coordinates | null;
  onChange: (coords: Coordinates | null) => void;
};

export function PinPickerMapLazy({ value, onChange }: Props) {
  const t = useTranslations("delivery");
  const [open, setOpen] = useState(value !== null);

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-foreground">{t("pinTitle")}</p>
          <p className="text-xs text-muted-foreground">{t("pinSubtitle")}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen((prev) => !prev)}
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{open ? t("pinToggleHide") : t("pinToggleShow")}</span>
        </Button>
      </div>

      {open ? <PinPickerMapClient value={value} onChange={onChange} /> : null}
    </div>
  );
}
