import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { LayoutDashboard, ShieldCheck } from "lucide-react";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { BRAND } from "@/lib/constants";
import idMessages from "@/messages/id.json";

export const metadata: Metadata = {
  title: {
    default: BRAND.adminName,
    template: `%s | ${BRAND.adminName}`,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Pertahanan berlapis di sisi server (tidak hanya mengandalkan middleware)
  const { user, profile } = await getCurrentUserProfile();
  if (!user) {
    redirect("/login?next=/admin");
  }
  if (profile?.role !== "admin") {
    redirect("/");
  }

  return (
    <NextIntlClientProvider locale="id" messages={idMessages}>
      <div className="flex min-h-screen bg-surface-muted text-foreground">
        <aside className="hidden w-64 shrink-0 border-r border-border bg-surface md:flex md:flex-col">
          <div className="flex h-16 items-center gap-2.5 border-b border-border px-6">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-tight">
              {idMessages.adminLayout.brand}
            </span>
          </div>

          <nav
            aria-label={idMessages.adminLayout.sidebarTitle}
            className="flex-1 p-4"
          >
            <Link
              href="/admin"
              className="flex items-center gap-2.5 rounded-xl bg-surface-subtle px-3 py-2.5 text-sm font-semibold text-primary"
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              <span>{idMessages.adminLayout.dashboard}</span>
            </Link>
          </nav>

          <div className="border-t border-border p-4">
            <Link
              href="/"
              className="block rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {idMessages.adminLayout.backToUser}
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
            <span className="text-sm font-semibold md:hidden">
              {idMessages.adminLayout.brand}
            </span>
            <span className="hidden text-sm font-medium text-muted-foreground md:inline">
              {idMessages.adminLayout.sidebarTitle}
            </span>
            <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium text-primary">
              {idMessages.adminLayout.statusBadge}
            </span>
            <LogoutButton className="py-1.5 text-xs" />
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </NextIntlClientProvider>
  );
}
