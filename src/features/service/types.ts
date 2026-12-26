import type { Database } from "@/types/database.types";

export type TicketStatus = Database["public"]["Enums"]["ticket_status"];
export type ServiceIssueCategory =
  Database["public"]["Enums"]["service_issue_category"];
export type TicketType = "service" | "warranty_claim";
export type PickupMethod = "antar_sendiri" | "jemput";

export type ServiceTicketSummary = {
  id: string;
  ticketNumber: string;
  ticketType: TicketType;
  deviceType: string;
  brand: string;
  model: string | null;
  category: ServiceIssueCategory;
  status: TicketStatus;
  createdAt: string;
};

export type TicketEventRow = {
  id: string;
  status: TicketStatus;
  eventType:
    | "status_change"
    | "customer_note"
    | "system"
    | "admin_reply"
    | "estimate_proposed"
    | "estimate_response";
  note: string;
  createdAt: string;
};

export type ServiceTicketDetail = ServiceTicketSummary & {
  serialNumber: string | null;
  issueDescription: string;
  contactName: string | null;
  contactPhone: string | null;
  pickupMethod: PickupMethod;
  preferredDate: string | null;
  warrantyId: string | null;
  rfqId: string | null;
  warrantyStatusAtSubmission: string | null;
  estimatedCost: number | null;
  estimateNote: string | null;
  estimateStatus: "none" | "proposed" | "approved" | "declined";
  estimateValidUntil: string | null;
  photos: Array<{ path: string; signedUrl: string | null }>;
  events: TicketEventRow[];
};

export type AcceptedRfqOption = {
  id: string;
  rfqNumber: string;
  companyName: string;
  createdAt: string;
};

export type ServiceActionResult = {
  success: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  ticketId?: string;
  ticketNumber?: string;
};
