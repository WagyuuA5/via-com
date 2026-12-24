import type { Metadata } from "next";
import { requireAdmin } from "@/features/admin/guard";
import { ReviewsManager } from "@/features/admin/components/reviews-manager";
import {
  getPendingReviewsCount,
  listAdminReviews,
} from "@/features/reviews/queries";

export const metadata: Metadata = {
  title: "Ulasan Pelanggan",
};

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  await requireAdmin();
  const [reviews, pendingCount] = await Promise.all([
    listAdminReviews(),
    getPendingReviewsCount(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Moderasi Ulasan Pelanggan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tinjau, setujui, balas, atau sorot ulasan pelanggan ke beranda.{" "}
            {pendingCount > 0 ? (
              <strong className="text-amber-700">
                {pendingCount} ulasan menunggu tinjauan.
              </strong>
            ) : (
              "Tidak ada ulasan yang menunggu."
            )}
          </p>
        </div>
      </div>

      <ReviewsManager initialReviews={reviews} />
    </div>
  );
}
