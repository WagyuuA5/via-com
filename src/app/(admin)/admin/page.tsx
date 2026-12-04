import idMessages from "@/messages/id.json";

export default function AdminDashboardPage() {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
      <span className="inline-block rounded-full bg-surface-subtle px-3 py-1 text-xs font-semibold text-primary">
        {idMessages.adminLayout.statusBadge}
      </span>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-card-foreground">
        {idMessages.adminLayout.placeholderTitle}
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {idMessages.adminLayout.placeholderDescription}
      </p>
    </div>
  );
}
