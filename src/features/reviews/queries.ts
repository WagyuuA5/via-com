import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type {
  AdminReview,
  OwnReview,
  PublicReview,
  ReviewRejectionReason,
  ReviewServiceType,
  ReviewStatus,
} from "./types";

type RawPublicReviewRow = {
  id: string;
  service_type: string;
  product_id: string | null;
  rating: number;
  content: string;
  display_name: string;
  author_role: string | null;
  company: string | null;
  is_verified: boolean;
  admin_reply: string | null;
  admin_replied_at: string | null;
  is_featured: boolean;
  is_demo: boolean;
  created_at: string;
};

type RawFullReviewRow = RawPublicReviewRow & {
  user_id: string;
  order_id: string | null;
  rfq_id: string | null;
  ticket_id: string | null;
  status: string;
  rejection_reason: string | null;
  moderated_at: string | null;
  updated_at: string;
};

function mapPublicRow(row: RawPublicReviewRow): PublicReview {
  return {
    id: row.id,
    serviceType: row.service_type as ReviewServiceType,
    productId: row.product_id,
    rating: Number(row.rating),
    content: row.content,
    displayName: row.display_name,
    authorRole: row.author_role,
    company: row.company,
    isVerified: Boolean(row.is_verified),
    adminReply: row.admin_reply,
    adminRepliedAt: row.admin_replied_at,
    isFeatured: Boolean(row.is_featured),
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
  };
}

function mapOwnRow(row: RawFullReviewRow): OwnReview {
  return {
    ...mapPublicRow(row),
    status: row.status as ReviewStatus,
    rejectionReason: (row.rejection_reason as ReviewRejectionReason | null) ?? null,
    orderId: row.order_id,
    rfqId: row.rfq_id,
    ticketId: row.ticket_id,
    updatedAt: row.updated_at,
  };
}

/**
 * Daftar ulasan disetujui untuk halaman publik (anon, tanpa user_id/email).
 * Bagian 8.7: data is_demo tidak pernah tampil di produksi.
 */
export async function listApprovedReviews(options?: {
  featuredOnly?: boolean;
  productId?: string | null;
  limit?: number;
}): Promise<PublicReview[]> {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase.rpc(
      "list_approved_reviews" as never,
      {
        p_featured_only: options?.featuredOnly ?? false,
        p_product_id: options?.productId ?? null,
        p_limit: options?.limit ?? 50,
      } as never
    );

    if (error || !Array.isArray(data)) {
      return [];
    }

    const isProd = process.env.VERCEL_ENV === "production";
    return (data as RawPublicReviewRow[])
      .map(mapPublicRow)
      .filter((r) => (isProd ? !r.isDemo : true));
  } catch {
    return [];
  }
}

/**
 * Daftar ulasan milik pelanggan yang sedang masuk.
 */
export async function listMyReviews(): Promise<OwnReview[]> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];

    const { data, error } = await supabase
      .from("reviews" as never)
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error || !Array.isArray(data)) return [];
    return (data as RawFullReviewRow[]).map(mapOwnRow);
  } catch {
    return [];
  }
}

/**
 * Daftar seluruh ulasan untuk halaman moderasi admin (/admin/ulasan).
 */
export async function listAdminReviews(filters?: {
  status?: string;
  rating?: number;
  serviceType?: string;
  q?: string;
}): Promise<AdminReview[]> {
  const supabase = await createClient();
  let query = supabase
    .from("reviews" as never)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (filters?.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters?.rating && filters.rating >= 1 && filters.rating <= 5) {
    query = query.eq("rating", filters.rating);
  }
  if (filters?.serviceType && filters.serviceType !== "all") {
    query = query.eq("service_type", filters.serviceType);
  }

  const { data, error } = await query;
  if (error || !Array.isArray(data)) return [];

  let rows = (data as RawFullReviewRow[]).map((row) => ({
    ...mapOwnRow(row),
    userId: row.user_id,
    moderatedAt: row.moderated_at,
  }));

  const q = filters?.q?.trim().toLowerCase();
  if (q) {
    rows = rows.filter(
      (r) =>
        r.displayName.toLowerCase().includes(q) ||
        r.content.toLowerCase().includes(q) ||
        (r.company ?? "").toLowerCase().includes(q) ||
        (r.authorRole ?? "").toLowerCase().includes(q)
    );
  }

  return rows;
}

export async function getPendingReviewsCount(): Promise<number> {
  try {
    const supabase = await createClient();
    const { count, error } = await supabase
      .from("reviews" as never)
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}
