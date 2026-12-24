export type ReviewServiceType =
  | "sewa"
  | "pembelian"
  | "servis"
  | "garansi"
  | "pengantaran";

export type ReviewStatus = "pending" | "approved" | "rejected" | "hidden";

export type ReviewRejectionReason =
  | "spam"
  | "kata_kasar"
  | "data_pribadi"
  | "tidak_relevan";

export type PublicReview = {
  id: string;
  serviceType: ReviewServiceType;
  productId: string | null;
  rating: number;
  content: string;
  displayName: string;
  authorRole: string | null;
  company: string | null;
  isVerified: boolean;
  adminReply: string | null;
  adminRepliedAt: string | null;
  isFeatured: boolean;
  isDemo: boolean;
  createdAt: string;
};

export type OwnReview = PublicReview & {
  status: ReviewStatus;
  rejectionReason: ReviewRejectionReason | null;
  orderId: string | null;
  rfqId: string | null;
  ticketId: string | null;
  updatedAt: string;
};

export type AdminReview = OwnReview & {
  userId: string;
  moderatedAt: string | null;
};

export const REVIEW_SERVICE_LABELS: Record<
  ReviewServiceType,
  { id: string; en: string }
> = {
  sewa: { id: "Sewa Perangkat", en: "Device Rental" },
  pembelian: { id: "Pembelian", en: "Purchase" },
  servis: { id: "Servis", en: "Repair Service" },
  garansi: { id: "Garansi", en: "Warranty" },
  pengantaran: { id: "Pengantaran", en: "Delivery" },
};

export const REVIEW_REJECTION_LABELS: Record<
  ReviewRejectionReason,
  { id: string; en: string }
> = {
  spam: { id: "Spam / promosi tidak relevan", en: "Spam / promotional content" },
  kata_kasar: { id: "Mengandung kata kasar", en: "Contains abusive language" },
  data_pribadi: {
    id: "Memuat data pribadi sensitif",
    en: "Contains sensitive personal data",
  },
  tidak_relevan: {
    id: "Tidak relevan dengan layanan",
    en: "Not relevant to the service",
  },
};
