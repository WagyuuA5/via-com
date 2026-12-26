import { describe, expect, it } from "vitest";
import {
  buildContextWhatsAppMessage,
  buildWaLink,
  DEFAULT_WHATSAPP_CONTACTS,
  formatWhatsAppDisplay,
  normalizeWhatsAppMode,
  normalizeWhatsAppNumber,
  resolveActiveWhatsAppContacts,
  selectWhatsAppContact,
} from "../whatsapp";
import { whatsappContactsSchema } from "../whatsapp-schema";

describe("src/lib/whatsapp.ts (Fase 11B)", () => {
  it("normalizes 08..., +62..., 62..., and formatted Indonesian numbers", () => {
    expect(normalizeWhatsAppNumber("0856-9454-0860")).toBe("6285694540860");
    expect(normalizeWhatsAppNumber("+62 856-9454-0860")).toBe("6285694540860");
    expect(normalizeWhatsAppNumber("6285711117108")).toBe("6285711117108");
    expect(normalizeWhatsAppNumber("+62 (857) 1111-7108")).toBe("6285711117108");
    expect(normalizeWhatsAppNumber("006285694540860")).toBe("6285694540860");
  });

  it("rejects too short, too long, empty, and injected characters", () => {
    expect(normalizeWhatsAppNumber("")).toBeNull();
    expect(normalizeWhatsAppNumber("08123")).toBeNull();
    expect(normalizeWhatsAppNumber("628123456789012345")).toBeNull();
    expect(normalizeWhatsAppNumber("6285694540860?text=evil")).toBeNull();
    expect(normalizeWhatsAppNumber("javascript:alert(1)")).toBeNull();
    expect(normalizeWhatsAppNumber("62856<script>")).toBeNull();
  });

  it("formats normalized Indonesian numbers nicely for display", () => {
    expect(formatWhatsAppDisplay("6285694540860")).toBe("+62 856-9454-0860");
    expect(formatWhatsAppDisplay("6285711117108")).toBe("+62 857-1111-7108");
  });

  it("builds safe wa.me links with URL encoding, control-char stripping, and 800-char cap", () => {
    const link = buildWaLink("0856-9454-0860", "Halo\x00 tim & Via Computama?");
    expect(link).toBe("https://wa.me/6285694540860?text=Halo%20tim%20%26%20Via%20Computama%3F");

    const longText = "a".repeat(1200);
    const cappedLink = buildWaLink("6285694540860", longText);
    expect(cappedLink).not.toBeNull();
    const decoded = decodeURIComponent(cappedLink!.split("?text=")[1]!);
    expect(decoded.length).toBeLessThanOrEqual(800);
    expect(decoded.endsWith("…")).toBe(true);

    expect(buildWaLink("invalid", "Halo")).toBeNull();
  });

  it("generates bilingual contextual messages without leaking PII", () => {
    expect(buildContextWhatsAppMessage({ type: "general" }, "id")).toContain("Via Computama");
    expect(buildContextWhatsAppMessage({ type: "general" }, "en")).toContain("corporate laptop");
    expect(
      buildContextWhatsAppMessage(
        { type: "product", productName: "ThinkPad L14", mode: "rent" },
        "id"
      )
    ).toContain("ThinkPad L14");
    expect(buildContextWhatsAppMessage({ type: "rfq", rfqNumber: "RFQ-2026-001" }, "en")).toContain(
      "RFQ-2026-001"
    );
    expect(buildContextWhatsAppMessage({ type: "order", orderNumber: "ORD-2026-009" }, "id")).toContain(
      "ORD-2026-009"
    );
    expect(buildContextWhatsAppMessage({ type: "service", ticketNumber: "SRV-100" }, "id")).toContain(
      "SRV-100"
    );
    expect(buildContextWhatsAppMessage({ type: "warranty", serialNumber: "SN-DEMO-1" }, "en")).toContain(
      "SN-DEMO-1"
    );
    expect(buildContextWhatsAppMessage({ type: "delivery", location: "Bekasi" }, "id")).toContain(
      "Bekasi"
    );
  });

  it("validates max 5 contacts with Zod schema and resolves active contacts correctly", () => {
    const parsed = whatsappContactsSchema.safeParse(DEFAULT_WHATSAPP_CONTACTS);
    expect(parsed.success).toBe(true);

    const tooMany = Array.from({ length: 6 }, (_, i) => ({
      id: `a-${i}`,
      label: `Admin ${i}`,
      number: "085694540860",
      role: "CS",
      active: true,
      order: i,
    }));
    expect(whatsappContactsSchema.safeParse(tooMany).success).toBe(false);

    // Default fallback when DB not configured
    expect(resolveActiveWhatsAppContacts(undefined)).toHaveLength(2);
    // Explicit empty array from DB (all disabled) -> 0 contacts
    expect(resolveActiveWhatsAppContacts([])).toHaveLength(0);
    // Only 1 active
    const oneActive = resolveActiveWhatsAppContacts([
      { ...DEFAULT_WHATSAPP_CONTACTS[0]!, active: false },
      { ...DEFAULT_WHATSAPP_CONTACTS[1]!, active: true },
    ]);
    expect(oneActive).toHaveLength(1);
    expect(oneActive[0]?.number).toBe("6285711117108");
  });

  it("handles chooser, first, and round_robin WhatsApp modes accurately", () => {
    expect(normalizeWhatsAppMode("chooser")).toBe("chooser");
    expect(normalizeWhatsAppMode("first")).toBe("first");
    expect(normalizeWhatsAppMode("round_robin")).toBe("round_robin");
    expect(normalizeWhatsAppMode("invalid")).toBe("chooser");

    // 0 contacts -> none
    expect(selectWhatsAppContact([], "chooser")).toEqual({ action: "none" });

    // chooser with 2 contacts -> picker
    expect(selectWhatsAppContact(DEFAULT_WHATSAPP_CONTACTS, "chooser")).toEqual({
      action: "picker",
    });

    // first with 2 contacts -> always Admin 1
    const first = selectWhatsAppContact(DEFAULT_WHATSAPP_CONTACTS, "first");
    expect(first.action).toBe("direct");
    if (first.action === "direct") {
      expect(first.contact.number).toBe("6285694540860");
    }

    // round_robin cycles Admin 1 -> Admin 2 -> Admin 1
    const rr0 = selectWhatsAppContact(DEFAULT_WHATSAPP_CONTACTS, "round_robin", 0);
    expect(rr0.action).toBe("direct");
    if (rr0.action === "direct") {
      expect(rr0.contact.number).toBe("6285694540860");
      expect(rr0.nextIndex).toBe(1);
    }
    const rr1 = selectWhatsAppContact(DEFAULT_WHATSAPP_CONTACTS, "round_robin", 1);
    expect(rr1.action).toBe("direct");
    if (rr1.action === "direct") {
      expect(rr1.contact.number).toBe("6285711117108");
      expect(rr1.nextIndex).toBe(0);
    }
  });
});
