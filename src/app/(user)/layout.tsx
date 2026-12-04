import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Laptop } from "lucide-react";

export default async function UserLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const t = await getTranslations();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Laptop className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>{t("common.brand")}</span>
          </Link>

          <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium text-primary">
            {t("userLayout.statusBadge")}
          </span>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border bg-surface-subtle/50">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-6 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <span>
            &copy; {new Date().getFullYear()} {t("common.brand")}.{" "}
            {t("userLayout.footerNote")}
          </span>
          <Link
            href="/admin"
            className="font-medium text-primary hover:underline"
          >
            {t("userLayout.adminLink")}
          </Link>
        </div>
      </footer>
    </div>
  );
}
