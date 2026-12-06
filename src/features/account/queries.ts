import { getJakartaTodayIso } from "@/features/delivery/schemas";
import { createClient } from "@/lib/supabase/server";
import type {
  AccountActivityItem,
  AccountDashboardData,
  PrivacyRequestRow,
  PrivacyRequestStatus,
  PrivacyRequestType,
} from "./types";

export async function getAccountDashboardData(): Promise<AccountDashboardData> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      counts: {
        activeRfqs: 0,
        activeOrders: 0,
        openTickets: 0,
        activeWarranties: 0,
      },
      recentActivity: [],
    };
  }

  const today = getJakartaTodayIso();

  // Query paralel efisien tanpa N+1
  const [rfqRes, orderRes, ticketRes, warrantyRes] = await Promise.all([
    supabase
      .from("rfq")
      .select("id, rfq_number, company_name, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("orders")
      .select("id, order_number, status, total, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("service_tickets")
      .select("id, ticket_number, brand, device_type, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("warranties")
      .select("id, status, end_date")
      .eq("status", "active")
      .gte("end_date", today),
  ]);

  const rfqs = (rfqRes.data ?? []) as Array<{
    id: string;
    rfq_number: string;
    company_name: string;
    status: string;
    created_at: string;
  }>;

  const orders = (orderRes.data ?? []) as Array<{
    id: string;
    order_number: string;
    status: string;
    total: number;
    created_at: string;
  }>;

  const tickets = (ticketRes.data ?? []) as Array<{
    id: string;
    ticket_number: string;
    brand: string;
    device_type: string;
    status: string;
    created_at: string;
  }>;

  const activeRfqs = rfqs.filter((r) =>
    ["submitted", "reviewing", "quoted"].includes(r.status)
  ).length;

  const activeOrders = orders.filter((o) =>
    ["pending", "paid", "processing", "shipped"].includes(o.status)
  ).length;

  const openTickets = tickets.filter((tk) =>
    ["open", "diagnosing", "waiting_parts", "repairing"].includes(tk.status)
  ).length;

  const activeWarranties = (warrantyRes.data ?? []).length;

  const combined: AccountActivityItem[] = [
    ...rfqs.slice(0, 5).map((r) => ({
      id: `rfq-${r.id}`,
      kind: "rfq" as const,
      reference: r.rfq_number,
      subtitle: r.company_name,
      status: r.status,
      href: `/akun/penawaran/${r.id}`,
      createdAt: r.created_at,
    })),
    ...orders.slice(0, 5).map((o) => ({
      id: `order-${o.id}`,
      kind: "order" as const,
      reference: o.order_number,
      subtitle: `Pesanan B2C`,
      status: o.status,
      href: `/akun/pesanan/${o.id}`,
      createdAt: o.created_at,
    })),
    ...tickets.slice(0, 5).map((tk) => ({
      id: `srv-${tk.id}`,
      kind: "service" as const,
      reference: tk.ticket_number,
      subtitle: `${tk.device_type} · ${tk.brand}`,
      status: tk.status,
      href: `/akun/servis/${tk.id}`,
      createdAt: tk.created_at,
    })),
  ]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .slice(0, 8);

  return {
    counts: {
      activeRfqs,
      activeOrders,
      openTickets,
      activeWarranties,
    },
    recentActivity: combined,
  };
}

export async function getUserPrivacyRequests(): Promise<PrivacyRequestRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("privacy_requests" as never)
    .select("id, type, status, note, created_at, handled_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  type RawReq = {
    id: string;
    type: PrivacyRequestType;
    status: PrivacyRequestStatus;
    note: string | null;
    created_at: string;
    handled_at: string | null;
  };

  return (data as unknown as RawReq[]).map((row) => ({
    id: row.id,
    type: row.type,
    status: row.status,
    note: row.note,
    createdAt: row.created_at,
    handledAt: row.handled_at,
  }));
}
