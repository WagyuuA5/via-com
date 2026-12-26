export type PrivacyRequestType = "export" | "delete";
export type PrivacyRequestStatus = "open" | "in_review" | "done" | "rejected";

export type PrivacyRequestRow = {
  id: string;
  type: PrivacyRequestType;
  status: PrivacyRequestStatus;
  note: string | null;
  createdAt: string;
  handledAt: string | null;
};

export type AccountActivityItem = {
  id: string;
  kind: "rfq" | "order" | "service";
  reference: string;
  subtitle: string;
  status: string;
  href: string;
  createdAt: string;
};

export type AccountDashboardData = {
  counts: {
    activeRfqs: number;
    activeOrders: number;
    openTickets: number;
    activeWarranties: number;
  };
  recentActivity: AccountActivityItem[];
};

export type AccountActionResult = {
  success: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
};
