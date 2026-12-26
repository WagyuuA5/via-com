import { describe, expect, it } from "vitest";
import {
  ALL_EMAIL_TEMPLATES,
  CUSTOMER_TEMPLATES,
  STAFF_TEMPLATES,
  constantTimeEqual,
  escapeHtml,
  renderEmailTemplate,
} from "../../../../supabase/functions/send-emails/templates/render";

describe("Transactional Email Templates & Secret Comparison (10B-A)", () => {
  const samplePayload = {
    ref_number: "VCOM-2026-0099",
    entity_id: "11111111-1111-4111-8111-111111111111",
    status: "in_progress",
    company_name: "PT Uji <script>alert(1)</script>",
    valid_until: "2026-12-31",
    courier_name: "JNE",
    tracking_number: "JNE-99999",
    delivery_date: "2026-12-20",
    delivery_window: "pagi",
    end_date: "2027-12-20",
    subject: "<b>Tanya</b> & Info",
    request_type: "delete",
    link_path: "/akun/pesanan/11111111-1111-4111-8111-111111111111",
  };

  it("merender seluruh 15 templat pelanggan dalam id & en tanpa placeholder kosong", () => {
    expect(CUSTOMER_TEMPLATES.length).toBe(15);
    for (const tpl of CUSTOMER_TEMPLATES) {
      for (const locale of ["id", "en"] as const) {
        const out = renderEmailTemplate(
          tpl,
          locale,
          samplePayload,
          "https://v-com.id"
        );
        expect(out.subject).toContain("VCOM-2026-0099");
        expect(out.html).toContain("VCOM-2026-0099");
        expect(out.html).not.toMatch(/\{\{.*\}\}|undefined|NaN/);
        expect(out.text).toContain("VCOM-2026-0099");
        expect(out.text).not.toMatch(/\{\{.*\}\}|undefined/);
        if (locale === "en") {
          expect(out.html).toContain("https://v-com.id/en/");
        } else {
          expect(out.html).toContain("https://v-com.id/akun/");
        }
      }
    }
  });

  it("merender seluruh 5 templat staf memakai ADMIN_URL di mode host, fallback SITE_URL di mode path, dan escape HTML", () => {
    expect(STAFF_TEMPLATES.length).toBe(5);
    expect(ALL_EMAIL_TEMPLATES.length).toBe(20);
    for (const tpl of STAFF_TEMPLATES) {
      const hostOut = renderEmailTemplate(
        tpl,
        "id",
        { ...samplePayload, link_path: "/admin/rfq/111" },
        "https://v-com.id",
        "https://admin.v-com.id"
      );
      expect(hostOut.subject).toContain("VCOM-2026-0099");
      expect(hostOut.html).not.toContain("<script>");
      expect(hostOut.html).toContain("https://admin.v-com.id/rfq/111");
      expect(hostOut.html).not.toContain("https://v-com.id/admin");

      const pathOut = renderEmailTemplate(
        tpl,
        "id",
        { ...samplePayload, link_path: "/admin/rfq/111" },
        "https://v-com.id"
      );
      expect(pathOut.html).toContain("https://v-com.id/admin/rfq/111");
    }
    expect(escapeHtml(`<img src=x onerror="alert('x')">&`)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;"
    );
  });

  it("constantTimeEqual membandingkan rahasia dengan benar", () => {
    expect(constantTimeEqual("secret-123", "secret-123")).toBe(true);
    expect(constantTimeEqual("secret-123", "secret-124")).toBe(false);
    expect(constantTimeEqual("secret-123", "secret-1234")).toBe(false);
    expect(constantTimeEqual("", "")).toBe(true);
    expect(constantTimeEqual("a", "")).toBe(false);
  });
});
