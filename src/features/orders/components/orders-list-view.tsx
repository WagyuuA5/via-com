import { Link } from "@/lib/i18n/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowRight, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatRupiah } from "@/features/catalog/utils";
import type { OrderSummaryRow } from "../types";
import { formatOrderDate } from "../utils";
import { OrderStatusBadge, PaymentStatusBadge } from "./order-status-badges";

export async function OrdersListView({ items }: { items: OrderSummaryRow[] }) {
  const t = await getTranslations("orders");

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
        <Button variant="primary" size="sm" asChild>
          <Link href="/beli">Belanja Laptop</Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center space-y-4 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-subtle text-primary">
              <Package className="h-6 w-6" aria-hidden="true" />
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
              <Link href="/beli">Lihat Katalog Beli</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((order) => (
            <Card key={order.id} className="hover:border-primary/40">
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-primary">
                      {order.orderNumber}
                    </span>
                    <OrderStatusBadge status={order.status} />
                    <PaymentStatusBadge status={order.paymentStatus} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatOrderDate(order.createdAt)} · {order.itemCount} unit
                  </p>
                  <p className="text-sm font-bold tabular-nums text-foreground">
                    {formatRupiah(order.total)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {order.status === "pending" &&
                  order.paymentStatus === "unpaid" ? (
                    <Button variant="primary" size="sm" asChild>
                      <Link href={`/akun/pesanan/${order.id}/bayar`}>
                        {t("payNowBtn")}
                      </Link>
                    </Button>
                  ) : null}
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/akun/pesanan/${order.id}`}>
                      <span>{t("viewDetailBtn")}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
