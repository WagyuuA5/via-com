import { createClient } from "@/lib/supabase/server";

export interface Admin9CDashboardCounts {
  openServiceTickets: number;
  newContactMessages: number;
  openPrivacyRequests: number;
  expiringWarranties30d: number;
}

export async function getAdmin9CDashboardCounts(): Promise<Admin9CDashboardCounts> {
  const supabase = await createClient();
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Jakarta",
  });
  const in30d = new Date(Date.now() + 30 * 86_400_000).toLocaleDateString(
    "en-CA",
    { timeZone: "Asia/Jakarta" },
  );

  const [ticketsRes, msgRes, privRes, wrRes] = await Promise.all([
    supabase
      .from("service_tickets")
      .select("id", { count: "exact", head: true })
      .in("status", ["open", "diagnosing", "waiting_parts", "repairing"]),
    supabase
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),
    supabase
      .from("privacy_requests")
      .select("id", { count: "exact", head: true })
      .in("status", ["open", "in_review"]),
    supabase
      .from("warranties")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .gte("end_date", today)
      .lte("end_date", in30d),
  ]);

  return {
    openServiceTickets: ticketsRes.count ?? 0,
    newContactMessages: msgRes.count ?? 0,
    openPrivacyRequests: privRes.count ?? 0,
    expiringWarranties30d: wrRes.count ?? 0,
  };
}

export async function listAdminServiceTickets(params: {
  q?: string;
  status?: string;
  ticketType?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("service_tickets")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.status && params.status !== "all") {
    if (params.status === "action_needed") {
      query = query.in("status", ["open", "diagnosing", "waiting_parts"]);
    } else {
      query = query.eq("status", params.status as never);
    }
  }
  if (params.ticketType && params.ticketType !== "all") {
    query = query.eq("ticket_type", params.ticketType);
  }
  if (params.category && params.category !== "all") {
    query = query.eq("category", params.category as never);
  }
  if (params.q?.trim()) {
    const q = params.q.trim();
    query = query.or(
      `ticket_number.ilike.%${q}%,contact_name.ilike.%${q}%,serial_number.ilike.%${q}%,brand.ilike.%${q}%`,
    );
  }

  const { data, count, error } = await query;
  if (error) throw error;
  return {
    rows: (data ?? []) as unknown as Array<{
      id: string;
      ticket_number: string;
      ticket_type: string;
      device_type: string;
      brand: string;
      model: string | null;
      serial_number: string | null;
      contact_name: string | null;
      contact_phone: string | null;
      status: string;
      estimate_status: string;
      created_at: string;
    }>,
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function getAdminServiceTicketDetail(id: string) {
  const supabase = await createClient();
  const [tkRes, evtRes, notesRes] = await Promise.all([
    supabase.from("service_tickets").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("ticket_events")
      .select("*")
      .eq("ticket_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("internal_notes")
      .select("*")
      .eq("entity_type", "service_ticket")
      .eq("entity_id", id)
      .order("created_at", { ascending: false }),
  ]);
  if (tkRes.error) throw tkRes.error;
  const ticket = tkRes.data as unknown as {
    id: string;
    ticket_number: string;
    ticket_type: string;
    device_type: string;
    brand: string;
    model: string | null;
    serial_number: string | null;
    category: string;
    issue_description: string;
    contact_name: string | null;
    contact_phone: string | null;
    pickup_method: string;
    status: string;
    estimated_cost: number | null;
    estimate_note: string | null;
    estimate_status: string;
    estimate_valid_until: string | null;
    warranty_status_at_submission: string | null;
    warranty_id: string | null;
    photos: string[] | null;
    created_at: string;
  } | null;
  if (!ticket) return null;

  let warranty = null;
  if (ticket.warranty_id) {
    const { data } = await supabase
      .from("warranties")
      .select("*")
      .eq("id", ticket.warranty_id)
      .maybeSingle();
    warranty = data;
  }

  const signedPhotos: { path: string; url: string }[] = [];
  for (const p of ticket.photos ?? []) {
    const { data } = await supabase.storage
      .from("service-photos")
      .createSignedUrl(p, 300);
    if (data?.signedUrl) signedPhotos.push({ path: p, url: data.signedUrl });
  }

  return {
    ticket,
    events: (evtRes.data ?? []) as unknown as Array<{
      id: string;
      status: string;
      event_type: string;
      note: string;
      is_internal: boolean;
      created_at: string;
    }>,
    notes: notesRes.data ?? [],
    warranty: warranty as unknown as {
      serial_number: string;
      status: string;
      end_date: string;
    } | null,
    signedPhotos,
  };
}

export async function listAdminWarranties(params: {
  q?: string;
  status?: string;
  expiring30d?: boolean;
  page?: number;
  pageSize?: number;
}) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("warranties")
    .select(
      "*, products(name, slug), orders(order_number), profiles(full_name)",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.status && params.status !== "all") {
    query = query.eq("status", params.status);
  }
  if (params.expiring30d) {
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Jakarta",
    });
    const in30d = new Date(Date.now() + 30 * 86_400_000).toLocaleDateString(
      "en-CA",
      { timeZone: "Asia/Jakarta" },
    );
    query = query.eq("status", "active").gte("end_date", today).lte("end_date", in30d);
  }
  if (params.q?.trim()) {
    query = query.ilike("serial_number", `%${params.q.trim()}%`);
  }

  const { data, count, error } = await query;
  if (error) throw error;
  return { rows: data ?? [], total: count ?? 0, page, pageSize };
}

export async function listAdminContactMessages(params: {
  q?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("contact_messages")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.status && params.status !== "all") {
    query = query.eq("status", params.status);
  } else if (!params.status) {
    // Bawaan menyaring spam
    query = query.neq("status", "spam");
  }
  if (params.q?.trim()) {
    const q = params.q.trim();
    query = query.or(
      `name.ilike.%${q}%,email.ilike.%${q}%,subject.ilike.%${q}%`,
    );
  }

  const { data, count, error } = await query;
  if (error) throw error;
  return {
    rows: (data ?? []) as unknown as Array<{
      id: string;
      name: string;
      email: string;
      phone: string | null;
      company: string | null;
      subject: string;
      message: string;
      status: string;
      created_at: string;
    }>,
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function listAdminPrivacyRequests(params: {
  status?: string;
  page?: number;
  pageSize?: number;
}) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("privacy_requests")
    .select("*, profiles!privacy_requests_user_id_fkey(full_name, company_name, anonymized_at)", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.status && params.status !== "all") {
    query = query.eq("status", params.status);
  }

  const { data, count, error } = await query;
  if (error) throw error;
  return { rows: data ?? [], total: count ?? 0, page, pageSize };
}

export async function listAdminPosts(params: {
  q?: string;
  status?: string;
  locale?: string;
  page?: number;
  pageSize?: number;
}) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("posts")
    .select("*", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range(from, to);

  if (params.status && params.status !== "all") {
    query = query.eq("status", params.status);
  }
  if (params.locale && params.locale !== "all") {
    query = query.eq("locale", params.locale);
  }
  if (params.q?.trim()) {
    const q = params.q.trim();
    query = query.or(`title.ilike.%${q}%,slug.ilike.%${q}%`);
  }

  const { data, count, error } = await query;
  if (error) throw error;
  return {
    rows: (data ?? []) as unknown as Array<{
      id: string;
      locale: string;
      slug: string;
      title: string;
      status: string;
      published_at: string | null;
    }>,
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function getAdminPostById(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as {
    id: string;
    locale: string;
    slug: string;
    title: string;
    excerpt: string;
    content_md: string;
    cover_image_path: string | null;
    tags: string[] | null;
    status: string;
    published_at: string | null;
    seo_title: string | null;
    seo_description: string | null;
  } | null;
}

export async function listAdminUsers(params: {
  q?: string;
  role?: string;
  page?: number;
  pageSize?: number;
}) {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 20));
  const offset = (page - 1) * pageSize;

  const { data, error } = await supabase.rpc("admin_list_users", {
    p_search: params.q?.trim() || null,
    p_role: params.role && params.role !== "all" ? params.role : null,
    p_limit: pageSize,
    p_offset: offset,
  } as never);
  if (error) throw error;
  const rows = (data as unknown as Array<{
    id: string;
    email: string;
    full_name: string;
    phone: string | null;
    company_name: string | null;
    job_title: string | null;
    role: string;
    email_confirmed_at: string | null;
    last_sign_in_at: string | null;
    has_verified_mfa: boolean;
    anonymized_at: string | null;
    created_at: string;
    total_count: number;
  }>) ?? [];
  const total = Number(rows[0]?.total_count ?? rows.length);
  return { rows, total, page, pageSize };
}

export async function getAdminUserActivity(userId: string) {
  const supabase = await createClient();
  const [rfqRes, ordRes, tkRes, wrRes, notesRes] = await Promise.all([
    supabase
      .from("rfq")
      .select("id, rfq_number, status, quoted_total, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("orders")
      .select("id, order_number, status, payment_status, total, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("service_tickets")
      .select("id, ticket_number, status, ticket_type, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("warranties")
      .select("id, serial_number, status, end_date")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("internal_notes")
      .select("*")
      .eq("entity_type", "user")
      .eq("entity_id", userId)
      .order("created_at", { ascending: false }),
  ]);

  return {
    rfqs: rfqRes.data ?? [],
    orders: ordRes.data ?? [],
    tickets: tkRes.data ?? [],
    warranties: wrRes.data ?? [],
    notes: notesRes.data ?? [],
  };
}

export async function getAdminReportsData(params: {
  from: string;
  to: string;
  bucket?: "day" | "week" | "month";
}) {
  const supabase = await createClient();
  const bucket = params.bucket ?? "day";

  const [overviewRes, revSeriesRes, ordSeriesRes, topRes, srvRes] =
    await Promise.all([
      supabase.rpc("admin_report_overview", {
        p_from: params.from,
        p_to: params.to,
      } as never),
      supabase.rpc("admin_report_timeseries", {
        p_metric: "revenue",
        p_from: params.from,
        p_to: params.to,
        p_bucket: bucket,
      } as never),
      supabase.rpc("admin_report_timeseries", {
        p_metric: "orders",
        p_from: params.from,
        p_to: params.to,
        p_bucket: bucket,
      } as never),
      supabase.rpc("admin_report_top_products", {
        p_from: params.from,
        p_to: params.to,
        p_limit: 10,
      } as never),
      supabase.rpc("admin_report_service", {
        p_from: params.from,
        p_to: params.to,
      } as never),
    ]);

  if (overviewRes.error) throw overviewRes.error;
  if (revSeriesRes.error) throw revSeriesRes.error;
  if (ordSeriesRes.error) throw ordSeriesRes.error;
  if (topRes.error) throw topRes.error;
  if (srvRes.error) throw srvRes.error;

  const revRaw = (revSeriesRes.data as unknown as Array<{ bucket_date: string; value: number }>) ?? [];
  const ordRaw = (ordSeriesRes.data as unknown as Array<{ bucket_date: string; value: number }>) ?? [];
  const topRaw = (topRes.data as unknown as Array<{ product_id: string | null; name: string; units_sold: number; revenue: number }>) ?? [];

  return {
    overview: (overviewRes.data ?? {}) as Record<string, number | string>,
    revenueSeries: revRaw.map((r) => ({
      bucket_date: r.bucket_date,
      value: Number(r.value ?? 0),
    })),
    ordersSeries: ordRaw.map((r) => ({
      bucket_date: r.bucket_date,
      value: Number(r.value ?? 0),
    })),
    topProducts: topRaw.map((p) => ({
      product_id: p.product_id,
      name: p.name,
      units_sold: Number(p.units_sold ?? 0),
      revenue: Number(p.revenue ?? 0),
    })),
    serviceReport: (srvRes.data ?? {}) as {
      by_status?: Record<string, number>;
      by_category?: Record<string, number>;
      avg_resolution_hours?: number;
      median_resolution_hours?: number;
    },
  };
}

export type AdminInvitationRow = {
  id: string;
  email: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

export async function listAdminInvitations(): Promise<AdminInvitationRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("admin_invitations" as never)
    .select("id, email, expires_at, used_at, revoked_at, created_at")
    .order("created_at", { ascending: false })
    .limit(25);
  if (error) return [];
  return (data ?? []) as unknown as AdminInvitationRow[];
}

export async function countUnusedMfaBackupCodes(
  userId: string,
): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("admin_mfa_backup_codes" as never)
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("used_at", null);
  return count ?? 0;
}
