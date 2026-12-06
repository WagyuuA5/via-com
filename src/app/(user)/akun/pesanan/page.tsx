import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { OrdersListView } from "@/features/orders/components/orders-list-view";
import { getUserOrdersList } from "@/features/orders/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("orders");
  return { title: t("listTitle") };
}

export default async function AccountOrdersPage() {
  const { user } = await getCurrentUserProfile();
  if (!user) {
    redirect("/login?next=/akun/pesanan");
  }

  const items = await getUserOrdersList();

  return (
    <section className="vcom-container py-10 md:py-14">
      <div className="mx-auto max-w-4xl">
        <OrdersListView items={items} />
      </div>
    </section>
  );
}
