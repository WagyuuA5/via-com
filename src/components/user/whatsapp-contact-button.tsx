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

const FAB_CLASS =
  "vcom-press fixed right-4 bottom-20 z-30 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-transform duration-150 hover:scale-[1.02] hover:bg-[#166534] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none lg:right-6 lg:bottom-6";

const LINK_CLASS =
  "inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline";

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

  // Tentukan mode: 0 kontak -> /kontak; 1 kontak -> wa.me langsung; >=2 -> /kontak (no-JS) atau picker (JS)
  if (contacts.length === 0 && variant === "fab") return null;

  const isDirect = contacts.length === 1;
  const isPicker = contacts.length >= 2;
  const directHref = isDirect ? buildWaLink(contacts[0]!.number, message) : null;
  if (isDirect && !directHref) return null;

  const displayLabel = contacts.length === 0 ? label || t("fallbackContact") : buttonLabel;
  const handleClick = isPicker
    ? (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault();
        setPickerOpen(true);
      }
    : undefined;

  const icon = (
    <MessageCircle
      className={variant === "fab" ? "h-5 w-5 shrink-0" : "h-4 w-4 shrink-0"}
      aria-hidden="true"
    />
  );

  const inner =
    variant === "fab" ? (
      <>
        {icon}
        <span className="sr-only sm:hidden">{t("ariaLabel")}</span>
        <span className="hidden sm:inline">{displayLabel}</span>
      </>
    ) : (
      <>
        {icon}
        <span>{displayLabel}</span>
      </>
    );

  const sharedAria = isPicker
    ? { "aria-haspopup": "dialog" as const, "aria-expanded": pickerOpen }
    : {};

  const renderAnchor = (extraClass?: string) =>
    isDirect ? (
      <a
        href={directHref!}
        target="_blank"
        rel="noopener noreferrer"
        data-wa-fab={variant === "fab" ? "" : undefined}
        className={extraClass}
      >
        {inner}
      </a>
    ) : (
      <Link
        href="/kontak"
        onClick={handleClick}
        data-wa-fab={variant === "fab" ? "" : undefined}
        className={extraClass}
        {...sharedAria}
      >
        {inner}
      </Link>
    );

  const trigger =
    variant === "fab" ? (
      renderAnchor(cn(FAB_CLASS, className))
    ) : variant === "link" ? (
      renderAnchor(cn(LINK_CLASS, className))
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
        {renderAnchor()}
      </Button>
    );

  return (
    <>
      {trigger}
      {isPicker && pickerOpen ? (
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
