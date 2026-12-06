"use client";

import { useEffect, useState, useTransition } from "react";
import { Link } from "@/lib/i18n/navigation";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  Clock,
  FileUp,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatRupiah } from "@/features/catalog/utils";
import { DeliveryPreferenceForm } from "@/features/delivery/components/delivery-preference-form";
import { env } from "@/lib/env";
import { uploadPaymentProofAction } from "../actions";
import { manualTransferProvider } from "../payment/manual-transfer";
import { validatePaymentProofFile } from "../schemas";
import type { OrderDetailData } from "../types";
import { formatOrderDateTime } from "../utils";
import { OrderStatusBadge, PaymentStatusBadge } from "./order-status-badges";

function formatRemaining(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const totalSec = Math.floor(ms / 1000);
  const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export function PaymentInstructionsView({
  order,
  whatsappNumber,
  bankAccounts,
}: {
  order: OrderDetailData;
  whatsappNumber?: string;
  bankAccounts?: Array<{ bank: string; number: string; holder: string }>;
}) {
  const t = useTranslations("orders");
  const baseInstructions = manualTransferProvider.getInstructions({
    total: order.total,
    paymentCode: order.paymentCode,
    expiresAt: order.expiresAt,
  });
  const primaryBank = bankAccounts?.[0];
  const instructions = primaryBank
    ? {
        ...baseInstructions,
        bankName: primaryBank.bank,
        accountNumber: primaryBank.number,
        accountHolder: primaryBank.holder,
      }
    : baseInstructions;

  const [remainingMs, setRemainingMs] = useState<number>(() =>
    order.expiresAt ? new Date(order.expiresAt).getTime() - Date.now() : 0
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadedOk, setUploadedOk] = useState(
    order.paymentStatus === "proof_submitted"
  );
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!order.expiresAt) return;
    const target = new Date(order.expiresAt).getTime();
    const timer = setInterval(() => {
      setRemainingMs(target - Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [order.expiresAt]);

  const isExpired = order.expiresAt !== null && remainingMs <= 0;
  const canUpload =
    order.status === "pending" &&
    (order.paymentStatus === "unpaid" ||
      order.paymentStatus === "proof_submitted" ||
      order.paymentStatus === "failed") &&
    !isExpired;

  const rawPhone = whatsappNumber?.trim() ? whatsappNumber : env.whatsappNumber;
  const cleanPhone = rawPhone.replace(/\D/g, "");
  const waHref = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
        t("waOrderPrefill", { orderNumber: order.orderNumber })
      )}`
    : "/kontak";

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedFile) {
      setErrorMsg("Pilih file bukti transfer terlebih dahulu.");
      return;
    }

    const check = validatePaymentProofFile({
      name: selectedFile.name,
      size: selectedFile.size,
      type: selectedFile.type,
    });
    if (!check.valid) {
      setErrorMsg(check.message);
      return;
    }

    const fd = new FormData();
    fd.set("file", selectedFile);

    startTransition(async () => {
      const res = await uploadPaymentProofAction(order.id, fd);
      if (!res.success) {
        setErrorMsg(res.message ?? "Gagal mengunggah bukti transfer.");
        return;
      }
      setUploadedOk(true);
      setSelectedFile(null);
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-primary">
            {order.orderNumber}
          </p>
          <h1 className="vcom-h2 font-bold text-foreground">
            {t("payPageTitle")}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
      </div>

      {/* Nominal & Countdown */}
      <Card className="border-primary/30 bg-surface-subtle/50">
        <CardContent className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">
                {t("transferAmountLabel")}
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-primary">
                {formatRupiah(instructions.amountToPay)}
              </p>
              {instructions.uniqueCode ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("uniqueCodeLabel")}:{" "}
                  <strong className="text-foreground">
                    Rp {instructions.uniqueCode}
                  </strong>
                </p>
              ) : null}
            </div>

            {order.expiresAt ? (
              <div>
                <p className="text-xs text-muted-foreground">
                  {t("deadlineLabel")}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-lg font-bold tabular-nums text-foreground">
                  <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>
                    {isExpired ? t("expiredLabel") : formatRemaining(remainingMs)}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatOrderDateTime(order.expiresAt)}
                </p>
              </div>
            ) : null}
          </div>

          <Separator />

          <div className="space-y-1 text-sm">
            <p className="text-xs font-semibold text-muted-foreground uppercase">
              {t("bankTargetTitle")}
            </p>
            <p className="text-base font-bold text-foreground">
              {instructions.bankName} — {instructions.accountNumber}
            </p>
            <p className="text-muted-foreground">
              a.n. {instructions.accountHolder}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Upload Bukti Transfer */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("uploadProofTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {uploadedOk ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-success/30 bg-success-subtle/60 px-4 py-3 text-sm text-success-foreground">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{t("proofSubmittedNotice")}</span>
            </div>
          ) : null}

          {canUpload ? (
            <form onSubmit={handleUpload} className="space-y-4">
              <p className="text-xs text-muted-foreground">
                {t("uploadProofHint")}
              </p>

              <label
                htmlFor="payment-proof-input"
                className="flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-muted/50 px-4 py-3 text-sm font-medium text-foreground hover:border-primary/50"
              >
                <FileUp className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  {selectedFile ? selectedFile.name : "Pilih File Bukti Transfer"}
                </span>
              </label>
              <input
                id="payment-proof-input"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                onChange={(e) => {
                  setErrorMsg(null);
                  setSelectedFile(e.target.files?.[0] ?? null);
                }}
                className="sr-only"
              />

              {errorMsg ? (
                <p role="alert" className="text-xs text-destructive">
                  {errorMsg}
                </p>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  isLoading={isPending}
                  disabled={isPending || !selectedFile}
                >
                  {isPending ? t("uploadingProofBtn") : t("uploadProofBtn")}
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <a href={waHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>{t("confirmWaBtn")}</span>
                  </a>
                </Button>
              </div>
            </form>
          ) : null}

          <div className="pt-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/akun/pesanan/${order.id}`}>
                Lihat Detail Pesanan
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Preferensi Jadwal Pengantaran */}
      <DeliveryPreferenceForm
        orderId={order.id}
        orderStatus={order.status}
        initialDate={order.preferredDeliveryDate}
        initialWindow={order.preferredDeliveryWindow}
      />
    </div>
  );
}
