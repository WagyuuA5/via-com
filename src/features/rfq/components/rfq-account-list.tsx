import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowRight, FilePlus2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatRupiah } from "@/features/catalog/utils";
import type { RfqSummaryRow } from "../types";
import { formatRfqDate } from "../utils";
import { RfqStatusBadge } from "./rfq-status-badge";

type RfqAccountListProps = {
  items: RfqSummaryRow[];
};

export async function RfqAccountList({ items }: RfqAccountListProps) {
  const t = await getTranslations("rfq.account");

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="vcom-h2 font-bold text-foreground">
            {t("listTitle")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("listSubtitle")}
          </p>
        </div>

        <Button variant="primary" size="md" asChild>
          <Link href="/penawaran">
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            <span>{t("newRfqBtn")}</span>
          </Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center space-y-4 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-subtle text-primary">
              <FileText className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-foreground">
                {t("emptyTitle")}
              </h2>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                {t("emptyDesc")}
              </p>
            </div>
            <Button variant="primary" size="sm" asChild>
              <Link href="/penawaran">{t("newRfqBtn")}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} className="hover:border-primary/40">
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-sm font-bold text-primary">
                      {item.rfqNumber}
                    </span>
                    <RfqStatusBadge status={item.effectiveStatus} />
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    {item.companyName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatRfqDate(item.createdAt)} ·{" "}
                    {t("unitsCount", { count: item.totalUnits })} ·{" "}
                    {t("durationDays", { days: item.durationDays })} ·{" "}
                    {item.city}
                  </p>
                  {item.quotedTotal !== null ? (
                    <p className="text-xs font-semibold text-foreground">
                      {t("quoteTotalLabel")}: {formatRupiah(item.quotedTotal)}
                    </p>
                  ) : null}
                </div>

                <Button variant="outline" size="sm" asChild>
                  <Link href={`/akun/penawaran/${item.id}`}>
                    <span>{t("viewDetailBtn")}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
