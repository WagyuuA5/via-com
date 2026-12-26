"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarClock, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OrderStatus } from "@/features/orders/types";
import { SITE_CONFIG } from "@/lib/site-config";
import { setDeliveryPreferenceAction } from "../actions";
import {
  addDaysIso,
  getDayOfWeekUtc,
  getJakartaTodayIso,
} from "../schemas";
import type { DeliveryWindow } from "../types";
import { formatDeliveryDateId, getWindowDisplayLabel } from "../utils";

const LOCKED_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
]);

type Props = {
  orderId: string;
  orderStatus: OrderStatus;
  initialDate: string | null;
  initialWindow: DeliveryWindow | null;
  etaDaysMin?: number;
};

export function DeliveryPreferenceForm({
  orderId,
  orderStatus,
  initialDate,
  initialWindow,
  etaDaysMin = 1,
}: Props) {
  const t = useTranslations("delivery");
  const locale = useLocale() === "en" ? "en" : "id";
  const [isPending, startTransition] = useTransition();

  const { minDate, maxDate } = useMemo(() => {
    const today = getJakartaTodayIso();
    return {
      minDate: addDaysIso(today, Math.max(1, etaDaysMin)),
      maxDate: addDaysIso(today, 30),
    };
  }, [etaDaysMin]);

  const [date, setDate] = useState<string>(initialDate ?? "");
  const [windowSlot, setWindowSlot] = useState<DeliveryWindow>(
    initialWindow ?? "pagi"
  );
  const [savedDate, setSavedDate] = useState<string | null>(initialDate);
  const [savedWindow, setSavedWindow] = useState<DeliveryWindow | null>(
    initialWindow
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isLocked = LOCKED_STATUSES.has(orderStatus);
  const isSundaySelected = Boolean(date) && getDayOfWeekUtc(date) === 0;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!date) {
      setErrorMsg("Pilih tanggal preferensi pengantaran terlebih dahulu.");
      return;
    }
    if (isSundaySelected) {
      setErrorMsg(t("prefSundayError"));
      return;
    }

    startTransition(async () => {
      const res = await setDeliveryPreferenceAction({
        orderId,
        date,
        window: windowSlot,
        etaDaysMin,
      });

      if (!res.success) {
        setErrorMsg(res.message ?? "Gagal menyimpan preferensi jadwal.");
        return;
      }

      setSavedDate(res.preferredDate ?? date);
      setSavedWindow(res.preferredWindow ?? windowSlot);
      setSuccessMsg(t("prefSavedSuccess"));
    });
  }

  return (
    <Card className="border-border/80 shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <CalendarClock
              className="h-5 w-5 text-primary"
              aria-hidden="true"
            />
            <span>{t("prefTitle")}</span>
          </CardTitle>
          {savedDate && savedWindow ? (
            <Badge variant="secondary">{t("prefPendingConfirm")}</Badge>
          ) : null}
        </div>
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t("prefDisclaimer")}</span>
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {savedDate && savedWindow ? (
          <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm">
            <p className="text-xs text-muted-foreground">
              {t("prefCurrentLabel")}
            </p>
            <p className="mt-0.5 font-semibold text-foreground">
              {formatDeliveryDateId(savedDate)} ·{" "}
              {getWindowDisplayLabel(savedWindow, locale)}
            </p>
          </div>
        ) : null}

        {isLocked ? (
          <p className="text-xs text-muted-foreground">{t("prefLockedNote")}</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`pref-date-${orderId}`}>
                  {t("prefDateLabel")}
                </Label>
                <Input
                  id={`pref-date-${orderId}`}
                  type="date"
                  min={minDate}
                  max={maxDate}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  required
                />
                {isSundaySelected ? (
                  <p role="alert" className="text-xs text-danger">
                    {t("prefSundayError")}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label>{t("prefWindowLabel")}</Label>
                <div className="grid grid-cols-3 gap-2">
                  {SITE_CONFIG.deliveryWindows.map((slot) => {
                    const active = windowSlot === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          setWindowSlot(slot.id);
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        aria-pressed={active}
                        className={`rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                          active
                            ? "border-primary bg-primary/10 text-primary font-semibold"
                            : "border-border bg-surface text-foreground hover:bg-muted/50"
                        }`}
                      >
                        <span className="block">
                          {locale === "en" ? slot.labelEn : slot.labelId}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {slot.hours.replace(" WIB", "")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {errorMsg ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {errorMsg}
              </p>
            ) : null}

            {successMsg ? (
              <p
                role="status"
                className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{successMsg}</span>
              </p>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isPending || isSundaySelected || !date}
            >
              {isPending ? t("prefSavingBtn") : t("prefSaveBtn")}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
