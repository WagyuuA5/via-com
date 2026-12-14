"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { MessageCircle } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  buildContextWhatsAppMessage,
  buildWaLink,
  type WhatsAppContact,
  type WhatsAppMessageContext,
} from "@/lib/whatsapp";
import { useWhatsAppContacts } from "./whatsapp-contacts-context";

const WhatsAppContactPicker = dynamic(
  () =>
    import("./whatsapp-contact-picker").then((m) => m.WhatsAppContactPicker),
  { ssr: false }
);

const LAST_CONTACT_KEY = "vcom_last_wa_contact_id";

export type WhatsAppContactButtonProps = {
  variant?: "fab" | "primary" | "outline" | "secondary" | "cta-light" | "link";
  size?: "sm" | "md" | "lg";
  context?: WhatsAppMessageContext;
  /** Override pesan manual (opsional; default memakai pembuat pesan kontekstual). */
  customMessage?: string;
  /** Override label tombol (opsional). */
  label?: string;
  /** Override daftar kontak (opsional; default dari WhatsAppContactsProvider). */
  contacts?: WhatsAppContact[];
  className?: string;
};

export function WhatsAppContactButton({
  variant = "outline",
  size = "md",
  context = { type: "general" },
  customMessage,
  label,
  contacts: overrideContacts,
  className,
}: WhatsAppContactButtonProps) {
  const t = useTranslations("whatsapp");
  const locale = useLocale() as AppLocale;
  const ctx = useWhatsAppContacts();
  const contacts = overrideContacts ?? ctx.contacts;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [lastContactId, setLastContactId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAST_CONTACT_KEY);
      if (saved) setLastContactId(saved);
    } catch {
      // Abaikan bila localStorage tidak tersedia
    }
  }, []);

  const message =
    customMessage?.trim() || buildContextWhatsAppMessage(context, locale);
  const buttonLabel = label || t("label");

  // 0 kontak aktif: FAB disembunyikan; varian tombol/tautan mengarah ke /kontak
  if (contacts.length === 0) {
    if (variant === "fab") return null;
    if (variant === "link") {
      return (
        <Link
          href="/kontak"
          className={cn(
            "inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline",
            className
          )}
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{label || t("fallbackContact")}</span>
        </Link>
      );
    }
    return (
      <Button
        variant={variant === "cta-light" ? "outline" : variant}
        size={size}
        asChild
        className={className}
      >
        <Link href="/kontak">
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{label || t("fallbackContact")}</span>
        </Link>
      </Button>
    );
  }

  // 1 kontak aktif: langsung buka https://wa.me/...
  if (contacts.length === 1) {
    const single = contacts[0]!;
    const href = buildWaLink(single.number, message);
    if (!href) return null;

    if (variant === "fab") {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          data-wa-fab=""
          className={cn(
            "vcom-press fixed right-4 bottom-20 z-30 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-transform duration-150 hover:scale-[1.02] hover:bg-[#166534] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none lg:right-6 lg:bottom-6",
            className
          )}
        >
          <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="sr-only sm:hidden">{t("ariaLabel")}</span>
          <span className="hidden sm:inline">{buttonLabel}</span>
        </a>
      );
    }

    if (variant === "link") {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline",
            className
          )}
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{buttonLabel}</span>
        </a>
      );
    }

    return (
      <Button
        variant={variant === "cta-light" ? "outline" : variant}
        size={size}
        asChild
        className={cn(
          variant === "cta-light" &&
            "border-white/30 bg-transparent text-white hover:bg-white/10",
          className
        )}
      >
        <a href={href} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{buttonLabel}</span>
        </a>
      </Button>
    );
  }

  // >= 2 kontak aktif:
  // Tanpa JS: <a href="/kontak"> langsung menuju /kontak yang menampilkan semua tautan WhatsApp.
  // Dengan JS: onClick membuka popover/bottom-sheet pilihan Admin 1 & Admin 2.
  const handleOpenPicker = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setPickerOpen(true);
  };

  return (
    <>
      {variant === "fab" ? (
        <Link
          href="/kontak"
          onClick={handleOpenPicker}
          data-wa-fab=""
          aria-haspopup="dialog"
          aria-expanded={pickerOpen}
          className={cn(
            "vcom-press fixed right-4 bottom-20 z-30 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-transform duration-150 hover:scale-[1.02] hover:bg-[#166534] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none lg:right-6 lg:bottom-6",
            className
          )}
        >
          <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="sr-only sm:hidden">{t("ariaLabel")}</span>
          <span className="hidden sm:inline">{buttonLabel}</span>
        </Link>
      ) : variant === "link" ? (
        <Link
          href="/kontak"
          onClick={handleOpenPicker}
          aria-haspopup="dialog"
          aria-expanded={pickerOpen}
          className={cn(
            "inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline",
            className
          )}
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{buttonLabel}</span>
        </Link>
      ) : (
        <Button
          variant={variant === "cta-light" ? "outline" : variant}
          size={size}
          asChild
          className={cn(
            variant === "cta-light" &&
              "border-white/30 bg-transparent text-white hover:bg-white/10",
            className
          )}
        >
          <Link
            href="/kontak"
            onClick={handleOpenPicker}
            aria-haspopup="dialog"
            aria-expanded={pickerOpen}
          >
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{buttonLabel}</span>
          </Link>
        </Button>
      )}

      {pickerOpen ? (
        <WhatsAppContactPicker
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          contacts={contacts}
          message={message}
          operatingHours={ctx.operatingHours}
          lastContactId={lastContactId}
          onSelectContact={setLastContactId}
        />
      ) : null}
    </>
  );
}
