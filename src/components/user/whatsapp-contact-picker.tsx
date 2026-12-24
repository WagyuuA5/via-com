"use client";

import { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Clock, ExternalLink, FileText, Headset, MessageCircle, X } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { buildWaLink, type WhatsAppContact } from "@/lib/whatsapp";

const LAST_CONTACT_KEY = "vcom_last_wa_contact_id";

type WhatsAppContactPickerProps = {
  open: boolean;
  onClose: () => void;
  contacts: WhatsAppContact[];
  message: string;
  operatingHours: string;
  lastContactId: string | null;
  onSelectContact: (id: string) => void;
};

/**
 * Dialog Bantuan Mengambang (Fase 15 D.9):
 * Menampilkan pilihan Admin 1, Admin 2, dan Form Konsultasi — tanpa menuliskan nomor telepon.
 */
export function WhatsAppContactPicker({
  open,
  onClose,
  contacts,
  message,
  operatingHours,
  lastContactId,
  onSelectContact,
}: WhatsAppContactPickerProps) {
  const t = useTranslations("whatsapp");
  const locale = useLocale();
  const isEn = locale === "en";
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-3 sm:items-end sm:justify-end sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-picker-title"
    >
      <div
        ref={panelRef}
        className="vcom-fade-up w-full max-w-sm rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#16a34a]/15 text-[#16a34a]">
              <Headset className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="wa-picker-title"
                className="text-base font-bold text-foreground"
              >
                {isEn ? "Help & Consultation" : "Bantuan & Konsultasi"}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("pickerSubtitle")}
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={t("closePicker")}
            className="inline-flex min-h-[44px] min-w-[44px] -mt-2 -mr-2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="mt-4 space-y-2.5">
          {contacts.map((contact) => {
            const href = buildWaLink(contact.number, message);
            if (!href) return null;
            const isLast = lastContactId === contact.id;
            return (
              <li key={contact.id}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    try {
                      window.localStorage.setItem(LAST_CONTACT_KEY, contact.id);
                    } catch {
                      // Abaikan bila localStorage tidak tersedia
                    }
                    onSelectContact(contact.id);
                    onClose();
                  }}
                  className="vcom-press flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle/40 px-3.5 py-2.5 transition-colors hover:border-[#16a34a]/50 hover:bg-[#16a34a]/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#16a34a] text-white">
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-foreground">
                          {contact.label}
                        </span>
                        {isLast ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            {t("lastContacted")}
                          </span>
                        ) : null}
                      </div>
                      {contact.role ? (
                        <p className="truncate text-xs text-muted-foreground">
                          {contact.role}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <ExternalLink
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </a>
              </li>
            );
          })}

          <li>
            <Link
              href="/penawaran"
              onClick={onClose}
              className="vcom-press flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 transition-colors hover:border-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0d6efd] text-white">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">
                    {isEn ? "Consultation Form" : "Form Konsultasi"}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {isEn
                      ? "Submit corporate rental or purchase inquiry"
                      : "Ajukan kebutuhan sewa atau pembelian unit"}
                  </span>
                </div>
              </div>
              <ExternalLink
                className="h-4 w-4 shrink-0 text-primary"
                aria-hidden="true"
              />
            </Link>
          </li>
        </ul>

        <div className="mt-4 flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{operatingHours}</span>
        </div>
      </div>
    </div>
  );
}
