import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, Plus, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatOrderDate } from "@/features/orders/utils";
import { TicketStatusBadge } from "@/features/service/components/ticket-status-badge";
import { getUserServiceTicketsList } from "@/features/service/queries";
import { createClient } from "@/lib/supabase/server";

export default async function AkunServisPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/akun/servis");
  }

  const [t, tickets] = await Promise.all([
    getTranslations("service"),
    getUserServiceTicketsList(),
  ]);

  return (
    <div className="vcom-container py-8 sm:py-10 space-y-6">
      <div className="space-y-2">
        <Button variant="ghost" size="sm" asChild className="-ml-3">
          <Link href="/akun">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Akun</span>
          </Link>
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="vcom-h2 font-bold text-foreground">
              {t("accountTitle")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("accountSubtitle")}
            </p>
          </div>
          <Button variant="primary" size="md" asChild>
            <Link href="/servis/baru">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t("newTicketBtn")}</span>
            </Link>
          </Button>
        </div>
      </div>

      {tickets.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 py-12 text-center">
            <Wrench
              className="mx-auto h-10 w-10 text-muted-foreground/60"
              aria-hidden="true"
            />
            <p className="text-base font-semibold text-foreground">
              {t("emptyTitle")}
            </p>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              {t("emptyDesc")}
            </p>
            <div className="pt-2">
              <Button variant="primary" size="md" asChild>
                <Link href="/servis/baru">{t("newTicketBtn")}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {tickets.map((tk) => (
            <Link
              key={tk.id}
              href={`/akun/servis/${tk.id}`}
              className="block rounded-2xl border border-border bg-card p-5 transition hover:border-primary/40 hover:shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary">
                      {tk.ticketNumber}
                    </span>
                    <Badge variant="outline">
                      {tk.ticketType === "warranty_claim"
                        ? t("typeWarranty")
                        : t("typeService")}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    {tk.deviceType} · {tk.brand} {tk.model ?? ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t(`categories.${tk.category}`)} ·{" "}
                    {formatOrderDate(tk.createdAt)}
                  </p>
                </div>
                <TicketStatusBadge status={tk.status} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
