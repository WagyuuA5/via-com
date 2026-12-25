/**
 * Renderer templat email transaksional V-com.id (ID & EN) + utilitas keamanan.
 * Bebas dependensi Node/Deno sehingga dapat diuji langsung di Vitest maupun dijalankan di Deno Edge Function.
 */

export type EmailLocale = "id" | "en";

export const CUSTOMER_TEMPLATES = [
  "rfq_submitted",
  "rfq_quoted",
  "order_created",
  "payment_rejected",
  "payment_verified",
  "order_shipped",
  "order_delivered",
  "delivery_confirmed",
  "ticket_created",
  "ticket_status_changed",
  "ticket_reply",
  "service_estimate_proposed",
  "privacy_request_received",
  "privacy_request_handled",
  "warranty_registered",
] as const;

export const STAFF_TEMPLATES = [
  "rfq_submitted_staff",
  "payment_proof_submitted_staff",
  "ticket_created_staff",
  "contact_message_received_staff",
  "privacy_request_staff",
] as const;

export const ALL_EMAIL_TEMPLATES = [
  ...CUSTOMER_TEMPLATES,
  ...STAFF_TEMPLATES,
] as const;

export type EmailTemplateKey = (typeof ALL_EMAIL_TEMPLATES)[number];

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(value: unknown): string {
  const str = value == null ? "" : String(value);
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Perbandingan string konstan-waktu untuk header rahasia bersama Edge Function.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  const maxLen = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

function buildActionUrl(
  siteUrl: string,
  linkPath: string,
  locale: EmailLocale,
  adminUrl?: string
): string {
  const base = siteUrl.trim().replace(/\/+$/, "");
  const cleanPath = linkPath.startsWith("/") ? linkPath : `/${linkPath}`;
  if (cleanPath === "/admin" || cleanPath.startsWith("/admin/")) {
    const cleanAdminBase = (adminUrl ?? "").trim().replace(/\/+$/, "");
    if (cleanAdminBase) {
      const sub = cleanPath === "/admin" ? "/" : cleanPath.slice(6);
      return `${cleanAdminBase}${sub}`;
    }
    return base ? `${base}${cleanPath}` : "";
  }
  if (!base) return "";
  if (locale === "en" && !cleanPath.startsWith("/en/")) {
    return `${base}/en${cleanPath}`;
  }
  return `${base}${cleanPath}`;
}

function wrapHtml(params: {
  locale: EmailLocale;
  heading: string;
  bodyLines: string[];
  ctaLabel: string;
  ctaUrl: string;
  siteUrl: string;
}): string {
  const footerNote =
    params.locale === "en"
      ? "This is an automated transactional email from Via Computama. Please do not reply directly."
      : "Ini adalah email transaksional otomatis dari Via Computama. Mohon tidak membalas langsung email ini.";

  const cleanBase = params.siteUrl.trim().replace(/\/+$/, "");
  const headerBrandHtml = cleanBase.startsWith("https://")
    ? `<img src="${escapeHtml(cleanBase)}/brand/logo-wordmark-white.png" alt="Via Computama" height="28" style="display:block;height:28px;width:auto;border:0;color:#FFFFFF;font-size:18px;font-weight:700;" />`
    : `<span style="color:#FFFFFF;font-size:18px;font-weight:700;letter-spacing:0.2px;">Via Computama</span>`;

  const paragraphs = params.bodyLines
    .map(
      (line) =>
        `<p style="margin:0 0 12px;color:#1E293B;font-size:15px;line-height:1.6;">${line}</p>`
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="${params.locale}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:12px;border:1px solid #E2E8F0;overflow:hidden;">
    <tr>
      <td style="background:#061B45;padding:20px 24px;">
        ${headerBrandHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <h1 style="margin:0 0 16px;color:#0F172A;font-size:20px;line-height:1.3;">${escapeHtml(params.heading)}</h1>
        ${paragraphs}
        ${
          params.ctaUrl
            ? `<p style="margin:24px 0 8px;">
          <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background:#0A3D91;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:8px;">${escapeHtml(params.ctaLabel)}</a>
        </p>
        <p style="margin:12px 0 0;color:#64748B;font-size:12px;word-break:break-all;">${escapeHtml(params.ctaUrl)}</p>`
            : ""
        }
      </td>
    </tr>
    <tr>
      <td style="background:#F8FAFC;padding:16px 24px;border-top:1px solid #E2E8F0;color:#64748B;font-size:12px;line-height:1.5;">
        ${escapeHtml(footerNote)}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderEmailTemplate(
  template: string,
  localeInput: string,
  payload: Record<string, unknown>,
  siteUrl: string,
  adminUrl?: string
): RenderedEmail {
  const locale: EmailLocale = localeInput === "en" ? "en" : "id";
  const ref = String(payload.ref_number ?? "-");
  const status = String(payload.status ?? "");
  const linkPath = String(payload.link_path ?? "/akun");
  const actionUrl = buildActionUrl(siteUrl, linkPath, locale, adminUrl);

  const r = escapeHtml(ref);
  const st = escapeHtml(status);
  const isEn = locale === "en";

  let subject = `[Via Computama] #${ref}`;
  let heading = isEn ? `Update for #${ref}` : `Pembaruan untuk #${ref}`;
  let bodyLines: string[] = [];
  let plainLines: string[] = [];
  let ctaLabel = isEn ? "Open in Account" : "Buka di Akun Anda";

  switch (template) {
    case "rfq_submitted":
      subject = isEn
        ? `[Via Computama] Rental Quote Request Received (${ref})`
        : `[Via Computama] Permintaan Penawaran Sewa Diterima (${ref})`;
      heading = isEn ? "Quote Request Received" : "Permintaan Penawaran Diterima";
      bodyLines = isEn
        ? [
            `We have received your corporate rental quote request <strong>${r}</strong>.`,
            `Our team will review your requirements and prepare an official quotation.`,
          ]
        : [
            `Permintaan penawaran sewa korporat Anda dengan nomor <strong>${r}</strong> telah kami terima.`,
            `Tim kami akan meninjau kebutuhan Anda dan menyiapkan penawaran resmi.`,
          ];
      plainLines = isEn
        ? [`Quote request ${ref} received. Track status in your account.`]
        : [`Permintaan penawaran ${ref} telah diterima. Pantau status di akun Anda.`];
      break;

    case "rfq_quoted": {
      const validUntil = payload.valid_until ? String(payload.valid_until) : "-";
      subject = isEn
        ? `[Via Computama] Quotation Ready (${ref})`
        : `[Via Computama] Penawaran Resmi Siap Ditinjau (${ref})`;
      heading = isEn ? "Your Quotation Is Ready" : "Penawaran Anda Siap Ditinjau";
      bodyLines = isEn
        ? [
            `Your quotation for request <strong>${r}</strong> is ready (valid until <strong>${escapeHtml(validUntil)}</strong>).`,
            `Sign in to your account to review and respond to the quotation.`,
          ]
        : [
            `Penawaran resmi untuk permintaan <strong>${r}</strong> sudah siap ditinjau (berlaku hingga <strong>${escapeHtml(validUntil)}</strong>).`,
            `Silakan masuk ke akun Anda untuk meninjau dan memberikan tanggapan.`,
          ];
      plainLines = isEn
        ? [`Quotation for ${ref} is ready (valid until ${validUntil}).`]
        : [`Penawaran ${ref} siap ditinjau (berlaku hingga ${validUntil}).`];
      break;
    }

    case "order_created":
      subject = isEn
        ? `[Via Computama] Order Created — Payment Instructions (${ref})`
        : `[Via Computama] Pesanan Dibuat — Instruksi Pembayaran (${ref})`;
      heading = isEn ? "Order Created" : "Pesanan Anda Berhasil Dibuat";
      bodyLines = isEn
        ? [
            `Order <strong>${r}</strong> has been created and is awaiting payment.`,
            `Open your account to view bank transfer instructions and upload your transfer receipt.`,
          ]
        : [
            `Pesanan <strong>${r}</strong> berhasil dibuat dan menunggu pembayaran.`,
            `Buka akun Anda untuk melihat instruksi transfer bank dan mengunggah bukti pembayaran.`,
          ];
      plainLines = isEn
        ? [`Order ${ref} created. Open your account for payment instructions.`]
        : [`Pesanan ${ref} dibuat. Buka akun Anda untuk instruksi pembayaran.`];
      ctaLabel = isEn ? "View Payment Instructions" : "Lihat Instruksi Pembayaran";
      break;

    case "payment_rejected":
      subject = isEn
        ? `[Via Computama] Payment Verification Needs Attention (${ref})`
        : `[Via Computama] Verifikasi Pembayaran Perlu Perbaikan (${ref})`;
      heading = isEn ? "Payment Proof Rejected" : "Bukti Pembayaran Perlu Diunggah Ulang";
      bodyLines = isEn
        ? [
            `We could not verify the payment proof for order <strong>${r}</strong>.`,
            `Please check the note in your account and upload a clear transfer receipt.`,
          ]
        : [
            `Bukti pembayaran untuk pesanan <strong>${r}</strong> belum dapat kami verifikasi.`,
            `Silakan periksa catatan di akun Anda dan unggah ulang bukti transfer yang jelas.`,
          ];
      plainLines = isEn
        ? [`Payment proof for order ${ref} requires re-upload.`]
        : [`Bukti pembayaran pesanan ${ref} perlu diunggah ulang.`];
      ctaLabel = isEn ? "Re-upload Payment Proof" : "Unggah Ulang Bukti Bayar";
      break;

    case "payment_verified":
      subject = isEn
        ? `[Via Computama] Payment Verified (${ref})`
        : `[Via Computama] Pembayaran Terverifikasi (${ref})`;
      heading = isEn ? "Payment Verified" : "Pembayaran Anda Terverifikasi";
      bodyLines = isEn
        ? [
            `Payment for order <strong>${r}</strong> has been verified. Your order is now being processed.`,
          ]
        : [
            `Pembayaran untuk pesanan <strong>${r}</strong> telah diverifikasi. Pesanan Anda sedang kami proses.`,
          ];
      plainLines = isEn
        ? [`Payment for order ${ref} is verified.`]
        : [`Pembayaran pesanan ${ref} telah diverifikasi.`];
      break;

    case "order_shipped": {
      const courier = String(payload.courier_name ?? "-");
      const tracking = String(payload.tracking_number ?? "-");
      subject = isEn
        ? `[Via Computama] Order Shipped (${ref})`
        : `[Via Computama] Pesanan Sedang Dikirim (${ref})`;
      heading = isEn ? "Your Order Is On The Way" : "Pesanan Anda Sedang Dikirim";
      bodyLines = isEn
        ? [
            `Order <strong>${r}</strong> has been dispatched via <strong>${escapeHtml(courier)}</strong>.`,
            `Tracking reference: <strong>${escapeHtml(tracking)}</strong>.`,
          ]
        : [
            `Pesanan <strong>${r}</strong> telah dikirim melalui <strong>${escapeHtml(courier)}</strong>.`,
            `Nomor resi / pengiriman: <strong>${escapeHtml(tracking)}</strong>.`,
          ];
      plainLines = isEn
        ? [`Order ${ref} shipped via ${courier} (tracking: ${tracking}).`]
        : [`Pesanan ${ref} dikirim via ${courier} (resi: ${tracking}).`];
      break;
    }

    case "order_delivered":
      subject = isEn
        ? `[Via Computama] Order Delivered (${ref})`
        : `[Via Computama] Pesanan Telah Diterima (${ref})`;
      heading = isEn ? "Order Delivered" : "Pesanan Telah Diterima";
      bodyLines = isEn
        ? [
            `Order <strong>${r}</strong> has been marked as delivered. Thank you for choosing Via Computama.`,
          ]
        : [
            `Pesanan <strong>${r}</strong> telah selesai diantar. Terima kasih telah berbelanja di Via Computama.`,
          ];
      plainLines = isEn
        ? [`Order ${ref} has been delivered.`]
        : [`Pesanan ${ref} telah selesai diantar.`];
      break;

    case "delivery_confirmed": {
      const dDate = String(payload.delivery_date ?? "-");
      const dWin = String(payload.delivery_window ?? "-");
      subject = isEn
        ? `[Via Computama] Delivery Schedule Confirmed (${ref})`
        : `[Via Computama] Jadwal Pengantaran Dikonfirmasi (${ref})`;
      heading = isEn ? "Delivery Schedule Confirmed" : "Jadwal Pengantaran Dikonfirmasi";
      bodyLines = isEn
        ? [
            `Delivery for order <strong>${r}</strong> is confirmed for <strong>${escapeHtml(dDate)}</strong> (${escapeHtml(dWin)}).`,
          ]
        : [
            `Jadwal pengantaran pesanan <strong>${r}</strong> telah dikonfirmasi pada <strong>${escapeHtml(dDate)}</strong> (${escapeHtml(dWin)}).`,
          ];
      plainLines = isEn
        ? [`Delivery for order ${ref} confirmed: ${dDate} (${dWin}).`]
        : [`Jadwal pengantaran ${ref} dikonfirmasi: ${dDate} (${dWin}).`];
      break;
    }

    case "ticket_created":
      subject = isEn
        ? `[Via Computama] Service Ticket Created (${ref})`
        : `[Via Computama] Tiket Servis Diterima (${ref})`;
      heading = isEn ? "Service Ticket Created" : "Tiket Servis Anda Diterima";
      bodyLines = isEn
        ? [
            `Your service ticket <strong>${r}</strong> has been logged. Our technician team will review it shortly.`,
          ]
        : [
            `Tiket servis <strong>${r}</strong> telah kami catat. Tim teknisi kami akan segera meninjaunya.`,
          ];
      plainLines = isEn
        ? [`Service ticket ${ref} created.`]
        : [`Tiket servis ${ref} telah dibuat.`];
      break;

    case "ticket_status_changed":
      subject = isEn
        ? `[Via Computama] Service Ticket Status Updated (${ref})`
        : `[Via Computama] Status Tiket Servis Diperbarui (${ref})`;
      heading = isEn ? "Service Ticket Updated" : "Pembaruan Status Tiket Servis";
      bodyLines = isEn
        ? [
            `The status of service ticket <strong>${r}</strong> is now <strong>${st}</strong>.`,
          ]
        : [
            `Status tiket servis <strong>${r}</strong> kini menjadi <strong>${st}</strong>.`,
          ];
      plainLines = isEn
        ? [`Service ticket ${ref} status changed to ${status}.`]
        : [`Status tiket servis ${ref} berubah menjadi ${status}.`];
      break;

    case "ticket_reply":
      subject = isEn
        ? `[Via Computama] New Reply on Service Ticket (${ref})`
        : `[Via Computama] Balasan Baru pada Tiket Servis (${ref})`;
      heading = isEn ? "New Reply from Via Computama Team" : "Balasan Baru dari Tim Via Computama";
      bodyLines = isEn
        ? [
            `Our team has posted a new reply on service ticket <strong>${r}</strong>. Open your account to read the full update.`,
          ]
        : [
            `Tim kami telah mengirim balasan baru pada tiket servis <strong>${r}</strong>. Masuk ke akun Anda untuk membacanya.`,
          ];
      plainLines = isEn
        ? [`New reply on service ticket ${ref}.`]
        : [`Ada balasan baru pada tiket servis ${ref}.`];
      break;

    case "service_estimate_proposed":
      subject = isEn
        ? `[Via Computama] Service Cost Estimate Ready (${ref})`
        : `[Via Computama] Estimasi Biaya Servis Siap Ditinjau (${ref})`;
      heading = isEn ? "Service Estimate Proposed" : "Estimasi Biaya Servis Tersedia";
      bodyLines = isEn
        ? [
            `A repair cost estimate for ticket <strong>${r}</strong> is ready for your approval in your account.`,
          ]
        : [
            `Estimasi biaya perbaikan untuk tiket <strong>${r}</strong> telah tersedia dan menunggu persetujuan Anda di akun.`,
          ];
      plainLines = isEn
        ? [`Repair cost estimate for ticket ${ref} is ready for approval.`]
        : [`Estimasi biaya servis tiket ${ref} menunggu persetujuan Anda.`];
      ctaLabel = isEn ? "Review Estimate" : "Tinjau Estimasi";
      break;

    case "privacy_request_received":
      subject = isEn
        ? `[Via Computama] Privacy Request Received (${ref})`
        : `[Via Computama] Permintaan Privasi Diterima (${ref})`;
      heading = isEn ? "Privacy Request Logged" : "Permintaan Privasi Diterima";
      bodyLines = isEn
        ? [
            `Your personal data privacy request (<strong>${r}</strong>) has been received and will be processed in accordance with applicable law.`,
          ]
        : [
            `Permintaan privasi data Anda (<strong>${r}</strong>) telah kami terima dan akan diproses sesuai ketentuan UU PDP.`,
          ];
      plainLines = isEn
        ? [`Privacy request ${ref} received.`]
        : [`Permintaan privasi ${ref} diterima.`];
      break;

    case "privacy_request_handled":
      subject = isEn
        ? `[Via Computama] Privacy Request Updated (${ref})`
        : `[Via Computama] Status Permintaan Privasi Diperbarui (${ref})`;
      heading = isEn ? "Privacy Request Updated" : "Pembaruan Permintaan Privasi";
      bodyLines = isEn
        ? [
            `Your privacy request <strong>${r}</strong> has been updated to status <strong>${st}</strong>.`,
          ]
        : [
            `Permintaan privasi <strong>${r}</strong> telah diperbarui dengan status <strong>${st}</strong>.`,
          ];
      plainLines = isEn
        ? [`Privacy request ${ref} updated: ${status}.`]
        : [`Permintaan privasi ${ref} diperbarui: ${status}.`];
      break;

    case "warranty_registered": {
      const endDate = String(payload.end_date ?? "-");
      subject = isEn
        ? `[Via Computama] Warranty Registered (${ref})`
        : `[Via Computama] Garansi Perangkat Terdaftar (${ref})`;
      heading = isEn ? "Device Warranty Registered" : "Garansi Perangkat Anda Terdaftar";
      bodyLines = isEn
        ? [
            `Warranty for serial number <strong>${r}</strong> is now registered in your account (valid until <strong>${escapeHtml(endDate)}</strong>).`,
          ]
        : [
            `Garansi untuk nomor seri <strong>${r}</strong> telah terdaftar di akun Anda (berlaku hingga <strong>${escapeHtml(endDate)}</strong>).`,
          ];
      plainLines = isEn
        ? [`Warranty ${ref} registered until ${endDate}.`]
        : [`Garansi ${ref} terdaftar hingga ${endDate}.`];
      break;
    }

    // --- STAFF NOTIFICATIONS (ID) ---
    case "rfq_submitted_staff":
      subject = `[Admin Via Computama] RFQ Baru Masuk (${ref})`;
      heading = "Permintaan Penawaran (RFQ) Baru";
      bodyLines = [
        `RFQ baru <strong>${r}</strong> (${escapeHtml(payload.company_name ?? "-")}) menunggu peninjauan tim sales.`,
      ];
      plainLines = [`RFQ baru ${ref} masuk. Buka panel admin untuk meninjau.`];
      ctaLabel = "Buka di Panel Admin";
      break;

    case "payment_proof_submitted_staff":
      subject = `[Admin Via Computama] Bukti Bayar Diunggah (${ref})`;
      heading = "Bukti Pembayaran Menunggu Verifikasi";
      bodyLines = [
        `Pelanggan mengunggah bukti pembayaran untuk pesanan <strong>${r}</strong>. Silakan verifikasi mutasi di panel admin.`,
      ];
      plainLines = [`Bukti bayar pesanan ${ref} menunggu verifikasi admin.`];
      ctaLabel = "Verifikasi di Admin";
      break;

    case "ticket_created_staff":
      subject = `[Admin Via Computama] Tiket Servis Baru (${ref})`;
      heading = "Tiket Servis Baru Masuk";
      bodyLines = [
        `Tiket servis baru <strong>${r}</strong> telah dibuat dan menunggu diagnosis.`,
      ];
      plainLines = [`Tiket servis baru ${ref} masuk.`];
      ctaLabel = "Buka Tiket di Admin";
      break;

    case "contact_message_received_staff":
      subject = `[Admin Via Computama] Pesan Kontak Baru (${ref})`;
      heading = "Pesan Kontak Publik Baru";
      bodyLines = [
        `Pesan kontak baru <strong>${r}</strong> (subjek: <strong>${escapeHtml(payload.subject ?? "-")}</strong>) masuk di kotak pesan admin.`,
      ];
      plainLines = [`Pesan kontak baru ${ref} masuk di panel admin.`];
      ctaLabel = "Lihat Pesan di Admin";
      break;

    case "privacy_request_staff":
      subject = `[Admin Via Computama] Permintaan Privasi Baru (${ref})`;
      heading = "Permintaan Privasi Data Baru";
      bodyLines = [
        `Permintaan privasi <strong>${r}</strong> (tipe: <strong>${escapeHtml(payload.request_type ?? "-")}</strong>) perlu ditindaklanjuti di panel admin.`,
      ];
      plainLines = [`Permintaan privasi baru ${ref} masuk di panel admin.`];
      ctaLabel = "Tinjau di Admin";
      break;

    default:
      bodyLines = [
        isEn
          ? `There is an update on reference <strong>${r}</strong>.`
          : `Ada pembaruan untuk referensi <strong>${r}</strong>.`,
      ];
      plainLines = [`Update for ${ref}.`];
      break;
  }

  const html = wrapHtml({
    locale,
    heading,
    bodyLines,
    ctaLabel,
    ctaUrl: actionUrl,
    siteUrl,
  });

  const text = actionUrl
    ? `${heading}\n\n${plainLines.join("\n")}\n\n${ctaLabel}: ${actionUrl}\n`
    : `${heading}\n\n${plainLines.join("\n")}\n`;

  return { subject, html, text };
}
