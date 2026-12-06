import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { RfqAccountList } from "@/features/rfq/components/rfq-account-list";
import { getUserRfqList } from "@/features/rfq/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("rfq.account");
  return {
    title: t("listTitle"),
  };
}

export default async function AccountRfqListPage() {
  const { user } = await getCurrentUserProfile();
  if (!user) {
    redirect("/login?next=/akun/penawaran");
  }

  const items = await getUserRfqList();

  return (
    <section className="vcom-container py-10 md:py-14">
      <div className="mx-auto max-w-4xl">
        <RfqAccountList items={items} />
      </div>
    </section>
  );
}
