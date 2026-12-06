"use client";

import { useState, useTransition } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cancelOrderAction } from "../actions";
import type { OrderStatus, PaymentStatus } from "../types";

type CancelOrderDialogProps = {
  orderId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
};

export function CancelOrderDialog({
  orderId,
  status,
  paymentStatus,
}: CancelOrderDialogProps) {
  const t = useTranslations("orders");
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const canCancel =
    status === "pending" &&
    (paymentStatus === "unpaid" || paymentStatus === "proof_submitted");

  if (!canCancel) return null;

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      const res = await cancelOrderAction(orderId, note);
      if (!res.success) {
        setError(res.message ?? "Gagal membatalkan pesanan.");
        return;
      }
      setOpen(false);
    });
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-destructive hover:bg-destructive-subtle/50 hover:text-destructive"
        >
          {t("cancelOrderBtn")}
        </Button>
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-[1px]" />
        <DialogPrimitive.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-2xl border border-border bg-background p-6 shadow-xl">
          <DialogPrimitive.Title className="text-lg font-bold text-foreground">
            {t("confirmCancelTitle")}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm text-muted-foreground">
            {t("confirmCancelDesc")}
          </DialogPrimitive.Description>

          <div className="space-y-1.5">
            <Label htmlFor="cancel-order-note">Alasan (Opsional)</Label>
            <Textarea
              id="cancel-order-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setOpen(false)}
            >
              Tutup
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={isPending}
              disabled={isPending}
              onClick={handleConfirm}
            >
              Ya, Batalkan
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
