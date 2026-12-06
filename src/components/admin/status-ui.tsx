import { Badge } from "@/components/ui/badge";

export function StatusBadge({
  active,
  activeLabel = "Aktif",
  inactiveLabel = "Nonaktif",
}: {
  active: boolean;
  activeLabel?: string;
  inactiveLabel?: string;
}) {
  return (
    <Badge variant={active ? "success" : "outline"}>
      {active ? activeLabel : inactiveLabel}
    </Badge>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center space-y-2">
      <p className="text-base font-semibold text-foreground">{title}</p>
      {description ? (
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs font-medium text-destructive">
      {message}
    </p>
  );
}

export function ToastBanner({
  ok,
  message,
}: {
  ok: boolean;
  message: string | null;
}) {
  if (!message) return null;
  return (
    <div
      role={ok ? "status" : "alert"}
      aria-live="polite"
      className={`rounded-xl border px-4 py-3 text-sm font-medium ${
        ok
          ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
          : "border-destructive/30 bg-destructive-subtle/60 text-destructive"
      }`}
    >
      {message}
    </div>
  );
}
