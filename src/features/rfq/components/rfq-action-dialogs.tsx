"use client";

import { useState, useTransition } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cancelRfqAction, respondToQuoteAction } from "../actions";
import type { RfqStatus } from "../types";

type RfqActionDialogsProps = {
  rfqId: string;
  effectiveStatus: RfqStatus;
};

type DialogMode = "accept" | "reject" | "cancel" | null;

export function RfqActionDialogs({
  rfqId,
  effectiveStatus,
}: RfqActionDialogsProps) {
  const t = useTranslations("rfq.account");
  const [mode, setMode] = useState<DialogMode>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const canRespond = effectiveStatus === "quoted";
  const canCancel =
    effectiveStatus === "submitted" || effectiveStatus === "quoted";

  if (!canRespond && !canCancel) return null;

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      const res =
        mode === "cancel"
          ? await cancelRfqAction(rfqId, note)
          : await respondToQuoteAction(rfqId, mode === "accept", note);

      if (!res.success) {
        setError(res.message ?? "Gagal memproses permintaan.");
        return;
      }

      setNote("");
      setMode(null);
    });
  };

  const title =
    mode === "accept"
      ? t("confirmAcceptTitle")
      : mode === "reject"
        ? t("confirmRejectTitle")
        : t("confirmCancelTitle");

  const desc =
    mode === "accept"
      ? t("confirmAcceptDesc")
      : mode === "reject"
        ? t("confirmRejectDesc")
        : t("confirmCancelDesc");

  return (
    <div className="flex flex-wrap gap-3">
      {canRespond ? (
        <>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => {
              setError(null);
              setMode("accept");
            }}
          >
            {t("acceptQuoteBtn")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => {
              setError(null);
              setMode("reject");
            }}
          >
            {t("rejectQuoteBtn")}
          </Button>
        </>
      ) : null}

      {canCancel ? (
        <Button
          type="button"
          variant="ghost"
          size="md"
          className="text-destructive hover:bg-destructive-subtle/50 hover:text-destructive"
          onClick={() => {
            setError(null);
            setMode("cancel");
          }}
        >
          {t("cancelRfqBtn")}
        </Button>
      ) : null}

      <DialogPrimitive.Root
        open={mode !== null}
        onOpenChange={(open) => {
          if (!open) {
            setMode(null);
            setError(null);
          }
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-[1px]" />
          <DialogPrimitive.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-background p-6 shadow-xl space-y-4">
            <DialogPrimitive.Title className="text-lg font-bold text-foreground">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-sm leading-relaxed text-muted-foreground">
              {desc}
            </DialogPrimitive.Description>

            <div className="space-y-1.5">
              <Label htmlFor="rfq-dialog-note">{t("noteInputLabel")}</Label>
              <Textarea
                id="rfq-dialog-note"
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
                onClick={() => setMode(null)}
              >
                {t("cancelDialogBtn")}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={isPending}
                disabled={isPending}
                onClick={handleConfirm}
              >
                {t("confirmBtn")}
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
