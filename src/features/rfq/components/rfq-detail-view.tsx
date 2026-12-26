import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Clock, Download, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatRupiah } from "@/features/catalog/utils";
import type { RfqDetailData } from "../types";
import { formatRfqDate, formatRfqDateTime } from "../utils";
import { RfqActionDialogs } from "./rfq-action-dialogs";
import { RfqStatusBadge } from "./rfq-status-badge";

type RfqDetailViewProps = {
  rfq: RfqDetailData;
};

export async function RfqDetailView({ rfq }: RfqDetailViewProps) {
  const t = await getTranslations("rfq");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" asChild className="-ml-3">
            <Link href="/akun/penawaran">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t("account.backToList")}</span>
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="vcom-h2 font-bold text-foreground">
              {rfq.rfqNumber}
            </h1>
            <RfqStatusBadge status={rfq.effectiveStatus} />
          </div>
          <p className="text-xs text-muted-foreground">
            {formatRfqDateTime(rfq.createdAt)}
          </p>
        </div>
      </div>

      {/* Penawaran Resmi Card (saat quoted atau expired dari quoted) */}
      {(rfq.status === "quoted" || rfq.quotedTotal !== null) ? (
        <Card className="border-primary/30 bg-surface-subtle/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {t("account.quoteCardTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {rfq.quotedTotal !== null ? (
                <div>
                  <p className="text-xs text-muted-foreground">
                    {t("account.quoteTotalLabel")}
                  </p>
                  <p className="text-2xl font-bold text-primary">
                    {formatRupiah(rfq.quotedTotal)}
                  </p>
                </div>
              ) : null}
              {rfq.quoteValidUntil ? (
                <div>
                  <p className="text-xs text-muted-foreground">
                    {t("account.quoteValidUntilLabel")}
                  </p>
                  <p className="text-base font-semibold text-foreground">
                    {formatRfqDate(rfq.quoteValidUntil)}
                  </p>
                </div>
              ) : null}
            </div>

            {rfq.effectiveStatus === "expired" ? (
              <p className="rounded-xl border border-warning/40 bg-warning-subtle/60 px-4 py-3 text-sm text-warning-foreground">
                {t("account.quoteExpiredNotice")}
              </p>
            ) : null}

            <RfqActionDialogs
              rfqId={rfq.id}
              effectiveStatus={rfq.effectiveStatus}
            />
          </CardContent>
        </Card>
      ) : (
        <RfqActionDialogs
          rfqId={rfq.id}
          effectiveStatus={rfq.effectiveStatus}
        />
      )}

      {/* Ringkasan Perusahaan & Pengantaran */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {t("wizard.reviewCompany")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <p className="font-semibold text-foreground">{rfq.companyName}</p>
            <p className="text-muted-foreground">
              {rfq.contactName}
              {rfq.contactRole ? ` (${rfq.contactRole})` : ""}
            </p>
            <p className="text-muted-foreground">
              {rfq.contactEmail} · {rfq.contactPhone}
            </p>
            {rfq.companyNpwp ? (
              <p className="text-xs text-muted-foreground">
                NPWP: {rfq.companyNpwp}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {t("wizard.reviewSchedule")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="font-medium text-foreground">
              Mulai {formatRfqDate(rfq.startDate)} ·{" "}
              {t("account.durationDays", { days: rfq.durationDays })}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">{rfq.city}</span>
              {rfq.isOutsideJabodetabek ? (
                <Badge variant="warning">{t("account.outsideBadge")}</Badge>
              ) : null}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {rfq.deliveryAddress}
            </p>
            {rfq.notes ? (
              <p className="pt-1 text-xs text-muted-foreground">
                Catatan: {rfq.notes}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Daftar Unit */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("account.itemsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border text-sm">
            {rfq.items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  {item.productSlug ? (
                    <Link
                      href={`/sewa/${item.productSlug}`}
                      className="font-semibold text-foreground hover:text-primary"
                    >
                      {item.productName}
                    </Link>
                  ) : (
                    <span className="font-semibold text-foreground">
                      {item.productName}
                    </span>
                  )}
                  {item.unitPriceQuoted !== null ? (
                    <p className="text-xs text-muted-foreground">
                      {t("account.unitPriceQuoted")}:{" "}
                      {formatRupiah(item.unitPriceQuoted)}
                    </p>
                  ) : null}
                </div>
                <span className="font-semibold text-primary">
                  {t("account.unitsCount", { count: item.quantity })}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Dokumen Terlampir (Signed URL privat) */}
      {rfq.documents.length > 0 ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {t("account.documentsTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border text-sm">
              {rfq.documents.map((doc) => (
                <li
                  key={doc.path}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText
                      className="h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-foreground">
                      {doc.name}
                    </span>
                  </div>
                  {doc.signedUrl ? (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={doc.signedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>{t("account.downloadDoc")}</span>
                      </a>
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {/* Garis Waktu Status dari rfq_events */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            {t("account.timelineTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-4">
            {rfq.events.map((ev, idx) => (
              <li key={ev.id} className="flex gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-primary">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <RfqStatusBadge status={ev.toStatus} />
                    <span className="text-xs text-muted-foreground">
                      {formatRfqDateTime(ev.createdAt)}
                    </span>
                  </div>
                  {ev.note ? (
                    <p className="text-sm text-muted-foreground">{ev.note}</p>
                  ) : null}
                  {idx < rfq.events.length - 1 ? (
                    <Separator className="mt-3" />
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
