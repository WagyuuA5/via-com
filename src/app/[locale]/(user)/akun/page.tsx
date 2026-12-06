import { redirect } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FileText, MapPin, Package, ShieldCheck, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { LogoutButton } from "@/features/auth/components/logout-button";

export default async function AccountPage() {
  const t = await getTranslations("auth");
  const tRfq = await getTranslations("rfq.account");
  const tOrders = await getTranslations("orders");
  const { user, profile } = await getCurrentUserProfile();

  if (!user) {
    redirect("/login?next=/akun");
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-card-foreground">
              {t("accountTitle")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("accountSubtitle")}
            </p>
          </div>
          <LogoutButton />
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">{t("fullNameLabel")}</dt>
            <dd className="mt-1 font-medium text-foreground">
              {profile?.full_name || "-"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("emailLabel")}</dt>
            <dd className="mt-1 font-medium text-foreground">
              {user.email || "-"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("companyNameLabel")}</dt>
            <dd className="mt-1 font-medium text-foreground">
              {profile?.company_name || "-"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("phoneLabel")}</dt>
            <dd className="mt-1 font-medium text-foreground">
              {profile?.phone || "-"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("roleLabel")}</dt>
            <dd className="mt-1">
              <span className="inline-flex rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-primary">
                {profile?.role ?? "user"}
              </span>
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-6">
          <Button variant="primary" size="sm" asChild>
            <Link href="/akun/penawaran">
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>{tRfq("menuLink")}</span>
            </Link>
          </Button>

          <Button variant="outline" size="sm" asChild>
            <Link href="/akun/pesanan">
              <Package className="h-4 w-4" aria-hidden="true" />
              <span>{tOrders("menuOrdersLink")}</span>
            </Link>
          </Button>

          <Button variant="outline" size="sm" asChild>
            <Link href="/akun/alamat">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <span>{tOrders("menuAddressesLink")}</span>
            </Link>
          </Button>

          <Button variant="outline" size="sm" asChild>
            <Link href="/akun/servis">
              <Wrench className="h-4 w-4" aria-hidden="true" />
              <span>Servis Saya</span>
            </Link>
          </Button>

          <Button variant="outline" size="sm" asChild>
            <Link href="/akun/garansi">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Garansi Saya</span>
            </Link>
          </Button>

          {profile?.role === "admin" ? (
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin">Buka V-com Admin</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
