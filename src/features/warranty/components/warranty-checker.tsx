"use client";

import { useState, useTransition } from "react";
import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  CheckCircle2,
  Search,
  ShieldAlert,
  ShieldOff,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkWarrantyAction } from "../actions";
import { formatWarrantyDateId } from "../schemas";
import type { WarrantyCheckState } from "../types";

type Props = {
  isLoggedIn: boolean;
};

export function WarrantyChecker({ isLoggedIn }: Props) {
  const t = useTranslations("warranty");
  const [serial, setSerial] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [result, setResult] = useState<WarrantyCheckState | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setInputError(null);
    if (!serial.trim()) {
      setInputError("Masukkan nomor seri perangkat terlebih dahulu.");
      return;
    }

    startTransition(async () => {
      const res = await checkWarrantyAction({
        serialNumber: serial,
        website: honeypot,
      });
      setResult(res);
    });
  }

  return (
    <Card className="border-border/80 shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
          <Search className="h-5 w-5 text-primary" aria-hidden="true" />
          <span>{t("formTitle")}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Honeypot tersembunyi untuk menyaring bot sederhana */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="warranty-website-hp">Website</label>
            <input
              id="warranty-website-hp"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="warranty-serial-input">{t("serialLabel")}</Label>
              <Input
                id="warranty-serial-input"
                value={serial}
                onChange={(e) => {
                  setSerial(e.target.value);
                  setInputError(null);
                }}
                placeholder={t("serialPlaceholder")}
                aria-invalid={Boolean(inputError)}
                aria-describedby={
                  inputError ? "warranty-serial-error" : undefined
                }
                autoComplete="off"
              />
              {inputError ? (
                <p
                  id="warranty-serial-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {inputError}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isPending}
              disabled={isPending}
              className="sm:w-auto"
            >
              {isPending ? t("checkingBtn") : t("checkBtn")}
            </Button>
          </div>
        </form>

        {/* Hasil pencarian diumumkan dengan aria-live="polite" */}
        <div role="status" aria-live="polite">
          {result?.state === "active" ? (
            <div className="space-y-4 rounded-2xl border border-emerald-300 bg-emerald-50/70 p-4 sm:p-5 dark:border-emerald-900 dark:bg-emerald-950/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className="h-5 w-5 text-emerald-600"
                    aria-hidden="true"
                  />
                  <p className="font-semibold text-foreground">
                    {t("statusActiveTitle")}
                  </p>
                </div>
                <Badge variant="success">{t("badgeActive")}</Badge>
              </div>
              <p className="text-sm text-foreground/90">
                {t("statusActiveDesc", {
                  date: formatWarrantyDateId(result.endDate),
                })}
              </p>
              <div className="flex flex-wrap gap-2.5">
                {isLoggedIn ? (
                  <Button variant="primary" size="md" asChild>
                    <Link href="/akun/garansi">{t("ctaClaim")}</Link>
                  </Button>
                ) : (
                  <Button variant="primary" size="md" asChild>
                    <Link href="/login?next=/akun/garansi">
                      {t("ctaLoginToClaim")}
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          ) : result?.state === "expired" ? (
            <div className="space-y-4 rounded-2xl border border-amber-300 bg-amber-50/70 p-4 sm:p-5 dark:border-amber-900 dark:bg-amber-950/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldOff
                    className="h-5 w-5 text-amber-600"
                    aria-hidden="true"
                  />
                  <p className="font-semibold text-foreground">
                    {t("statusExpiredTitle")}
                  </p>
                </div>
                <Badge variant="warning">{t("badgeExpired")}</Badge>
              </div>
              <p className="text-sm text-foreground/90">
                {t("statusExpiredDesc", {
                  date: formatWarrantyDateId(result.endDate),
                })}
              </p>
              <Button variant="outline" size="md" asChild>
                <Link href="/servis/baru">{t("ctaRegularService")}</Link>
              </Button>
            </div>
          ) : result?.state === "not_found" ? (
            <div className="space-y-2 rounded-2xl border border-border bg-muted/40 p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <ShieldAlert
                  className="h-5 w-5 text-muted-foreground"
                  aria-hidden="true"
                />
                <p className="font-semibold text-foreground">
                  {t("statusNotFoundTitle")}
                </p>
              </div>
              <p className="text-sm text-muted-foreground">
                {t("statusNotFoundDesc")}
              </p>
            </div>
          ) : result?.state === "rate_limited" ? (
            <div className="space-y-2 rounded-2xl border border-destructive/40 bg-destructive-subtle/60 p-4 sm:p-5">
              <div className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                <p className="font-semibold">{t("rateLimitedTitle")}</p>
              </div>
              <p className="text-sm text-destructive">
                {t("rateLimitedDesc")}
              </p>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
