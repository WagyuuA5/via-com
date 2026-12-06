import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { RfqDetailView } from "@/features/rfq/components/rfq-detail-view";
import { getUserRfqDetail } from "@/features/rfq/queries";

type DetailPageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("rfq.account");
  return {
    title: t("detailTitle"),
  };
}

export default async function AccountRfqDetailPage({
  params,
}: DetailPageProps) {
  const { user } = await getCurrentUserProfile();
  const { id } = await params;

  if (!user) {
    redirect(`/login?next=/akun/penawaran/${id}`);
  }

  const rfq = await getUserRfqDetail(id);
  if (!rfq) {
    notFound();
  }

  return (
    <section className="vcom-container py-10 md:py-14">
      <div className="mx-auto max-w-4xl">
        <RfqDetailView rfq={rfq} />
      </div>
    </section>
  );
}
