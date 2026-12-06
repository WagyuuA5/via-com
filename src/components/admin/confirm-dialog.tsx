"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type Props = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  isLoading?: boolean;
  variant?: "primary" | "destructive";
  children?: React.ReactNode;
  onConfirm: () => void;
  onCancel?: () => void;
  onOpenChange?: (open: boolean) => void;
};

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Ya, Lanjutkan",
  cancelLabel = "Batal",
  loading = false,
  isLoading = false,
  variant = "destructive",
  children,
  onConfirm,
  onCancel,
  onOpenChange,
}: Props) {
  if (!open) return null;
  const busy = loading || isLoading;
  const handleClose = () => {
    onCancel?.();
    onOpenChange?.(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <Card className="w-full max-w-md shadow-xl">
        <CardContent className="space-y-4 p-6">
          <div className="space-y-1.5">
            <h2
              id="confirm-dialog-title"
              className="text-base font-bold text-foreground"
            >
              {title}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {description}
            </p>
          </div>
          {children}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClose}
              disabled={busy}
            >
              {cancelLabel}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className={
                variant === "destructive"
                  ? "bg-destructive text-white hover:bg-destructive/90"
                  : undefined
              }
              isLoading={busy}
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
