"use client";

import { useState, useTransition } from "react";
import { Link } from "@/lib/i18n/navigation";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, Link2, ShieldCheck, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { linkWarrantyAction } from "../actions";
import { formatWarrantyDateId } from "../schemas";
import type { UserWarrantyRow } from "../types";

type Props = {
  warranties: UserWarrantyRow[];
};

export function AccountWarrantiesView({ warranties }: Props) {
  const t = useTranslations("warranty");
  const router = useRouter();
  const [serialNumber, setSerialNumber] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleLink(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    startTransition(async () => {
      const res = await linkWarrantyAction({ serialNumber, orderNumber });
      if (!res.success) {
        setErrorMsg(
          res.message ??
            "Nomor seri atau nomor pesanan tidak cocok, atau pesanan belum selesai diantar."
        );
        return;
      }
      setSuccessMsg(t("linkSuccess"));
      setSerialNumber("");
      setOrderNumber("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Form Tautkan Garansi */}
      <Card className="border-border/80 shadow-xs">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Link2 className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>{t("linkFormTitle")}</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            {t("linkFormSubtitle")}
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLink} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="link-serial">{t("serialLabel")}</Label>
                <Input
                  id="link-serial"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder={t("serialPlaceholder")}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="link-order">{t("orderNumberLabel")}</Label>
                <Input
                  id="link-order"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder={t("orderNumberPlaceholder")}
                  required
                />
              </div>
            </div>

            {errorMsg ? (
              <p role="alert" className="text-xs font-medium text-destructive">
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
              isLoading={isPending}
              disabled={isPending}
            >
              {isPending ? t("linkingBtn") : t("linkBtn")}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Daftar Garansi Milik User */}
      {warranties.length === 0 ? (
        <Card>
          <CardContent className="space-y-2 py-10 text-center">
            <ShieldCheck
              className="mx-auto h-10 w-10 text-muted-foreground/60"
              aria-hidden="true"
            />
            <p className="text-base font-semibold text-foreground">
              {t("emptyTitle")}
            </p>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              {t("emptyDesc")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {warranties.map((w) => (
            <Card key={w.id} className="border-border/80">
              <CardContent className="space-y-3.5 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold text-primary">
                      {w.serialNumber}
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {w.productName ?? "Perangkat Via Computama"}
                    </p>
                    {w.productBrand ? (
                      <p className="text-xs text-muted-foreground">
                        {w.productBrand}
                      </p>
                    ) : null}
                  </div>
                  <Badge variant={w.isActiveNow ? "success" : "warning"}>
                    {w.isActiveNow ? t("badgeActive") : t("badgeExpired")}
                  </Badge>
                </div>

                <p className="text-xs text-muted-foreground">
                  {w.isActiveNow
                    ? t("validUntil", { date: formatWarrantyDateId(w.endDate) })
                    : t("expiredOn", { date: formatWarrantyDateId(w.endDate) })}
                </p>

                {w.isActiveNow ? (
                  <Button variant="primary" size="sm" asChild>
                    <Link href={`/servis/baru?warrantyId=${w.id}`}>
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      <span>{t("ctaClaim")}</span>
                    </Link>
                  </Button>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">
                      {t("expiredHint")}
                    </p>
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/servis/baru?serial=${encodeURIComponent(
                          w.serialNumber
                        )}`}
                      >
                        <Wrench className="h-4 w-4" aria-hidden="true" />
                        <span>{t("ctaRegularService")}</span>
                      </Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
