import { createClient } from "@/lib/supabase/server";
import type {
  AcceptedRfqOption,
  PickupMethod,
  ServiceIssueCategory,
  ServiceTicketDetail,
  ServiceTicketSummary,
  TicketEventRow,
  TicketStatus,
  TicketType,
} from "./types";

export async function getUserServiceTicketsList(): Promise<
  ServiceTicketSummary[]
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("service_tickets")
    .select(
      "id, ticket_number, ticket_type, device_type, brand, model, category, status, created_at"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  type RawTicket = {
    id: string;
    ticket_number: string;
    ticket_type: TicketType;
    device_type: string;
    brand: string;
    model: string | null;
    category: ServiceIssueCategory;
    status: TicketStatus;
    created_at: string;
  };

  return (data as unknown as RawTicket[]).map((row) => ({
    id: row.id,
    ticketNumber: row.ticket_number,
    ticketType: row.ticket_type,
    deviceType: row.device_type,
    brand: row.brand,
    model: row.model,
    category: row.category,
    status: row.status,
    createdAt: row.created_at,
  }));
}

export async function getUserServiceTicketDetail(
  ticketId: string
): Promise<ServiceTicketDetail | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("service_tickets")
    .select(
      "id, ticket_number, ticket_type, device_type, brand, model, serial_number, category, issue_description, contact_name, contact_phone, pickup_method, preferred_date, warranty_id, rfq_id, warranty_status_at_submission, estimated_cost, estimate_note, estimate_status, estimate_valid_until, photos, status, created_at, ticket_events(id, status, event_type, note, is_internal, created_at)"
    )
    .eq("id", ticketId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data) return null;

  type RawDetail = {
    id: string;
    ticket_number: string;
    ticket_type: TicketType;
    device_type: string;
    brand: string;
    model: string | null;
    serial_number: string | null;
    category: ServiceIssueCategory;
    issue_description: string;
    contact_name: string | null;
    contact_phone: string | null;
    pickup_method: PickupMethod;
    preferred_date: string | null;
    warranty_id: string | null;
    rfq_id: string | null;
    warranty_status_at_submission: string | null;
    estimated_cost: number | null;
    estimate_note: string | null;
    estimate_status: "none" | "proposed" | "approved" | "declined";
    estimate_valid_until: string | null;
    photos: string[] | null;
    status: TicketStatus;
    created_at: string;
    ticket_events: Array<{
      id: string;
      status: TicketStatus;
      event_type: TicketEventRow["eventType"];
      note: string;
      is_internal?: boolean;
      created_at: string;
    }> | null;
  };

  const raw = data as unknown as RawDetail;

  const photoPaths = raw.photos ?? [];
  const photos = await Promise.all(
    photoPaths.map(async (path) => {
      const { data: signed } = await supabase.storage
        .from("service-photos")
        .createSignedUrl(path, 300);
      return { path, signedUrl: signed?.signedUrl ?? null };
    })
  );

  const events: TicketEventRow[] = [...(raw.ticket_events ?? [])]
    .filter((ev) => !ev.is_internal)
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )
    .map((ev) => ({
      id: ev.id,
      status: ev.status,
      eventType: ev.event_type,
      note: ev.note,
      createdAt: ev.created_at,
    }));

  return {
    id: raw.id,
    ticketNumber: raw.ticket_number,
    ticketType: raw.ticket_type,
    deviceType: raw.device_type,
    brand: raw.brand,
    model: raw.model,
    serialNumber: raw.serial_number,
    category: raw.category,
    issueDescription: raw.issue_description,
    contactName: raw.contact_name,
    contactPhone: raw.contact_phone,
    pickupMethod: raw.pickup_method,
    preferredDate: raw.preferred_date,
    warrantyId: raw.warranty_id,
    rfqId: raw.rfq_id,
    warrantyStatusAtSubmission: raw.warranty_status_at_submission,
    estimatedCost: raw.estimated_cost,
    estimateNote: raw.estimate_note,
    estimateStatus: raw.estimate_status ?? "none",
    estimateValidUntil: raw.estimate_valid_until,
    photos,
    status: raw.status,
    createdAt: raw.created_at,
    events,
  };
}

export async function getAcceptedUserRfqs(): Promise<AcceptedRfqOption[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("rfq")
    .select("id, rfq_number, company_name, created_at")
    .eq("user_id", user.id)
    .eq("status", "accepted")
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  type RawRfq = {
    id: string;
    rfq_number: string;
    company_name: string;
    created_at: string;
  };

  return (data as unknown as RawRfq[]).map((row) => ({
    id: row.id,
    rfqNumber: row.rfq_number,
    companyName: row.company_name,
    createdAt: row.created_at,
  }));
}
