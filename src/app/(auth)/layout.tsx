import Link from "next/link";
import { Laptop } from "lucide-react";
import { getTranslations } from "next-intl/server";

export default async function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const t = await getTranslations("common");

  return (
    <div className="flex min-h-screen flex-col bg-surface-subtle/60 text-foreground">
      <header className="flex h-16 items-center justify-center border-b border-border bg-background/90 px-4 backdrop-blur">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Laptop className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>{t("brand")}</span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        {children}
      </main>
    </div>
  );
}
