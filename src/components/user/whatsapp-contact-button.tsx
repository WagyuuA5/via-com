"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { Headset, MessageCircle } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  buildContextWhatsAppMessage,
  buildWaLink,
  selectWhatsAppContact,
  type WhatsAppContact,
  type WhatsAppMessageContext,
  type WhatsAppMode,
} from "@/lib/whatsapp";
import { useWhatsAppContacts } from "./whatsapp-contacts-context";

const WhatsAppContactPicker = dynamic(
  () =>
    import("./whatsapp-contact-picker").then((m) => m.WhatsAppContactPicker),
  { ssr: false }
);

const LAST_CONTACT_KEY = "vcom_last_wa_contact_id";
const ROUND_ROBIN_KEY = "vcom_wa_rr_idx";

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
  /** Override mode (opsional; default dari WhatsAppContactsProvider). */
  mode?: WhatsAppMode;
  className?: string;
};

const FAB_CLASS =
  "vcom-press fixed right-4 bottom-20 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#16a34a] text-white shadow-[0_10px_25px_-5px_rgba(22,163,74,0.55)] transition-transform duration-200 hover:scale-105 hover:bg-[#15803d] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none lg:right-6 lg:bottom-6";

const LINK_CLASS =
  "inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline";

export function WhatsAppContactButton({
  variant = "outline",
  size = "md",
  context = { type: "general" },
  customMessage,
  label,
  contacts: overrideContacts,
  mode: overrideMode,
  className,
}: WhatsAppContactButtonProps) {
  const t = useTranslations("whatsapp");
  const locale = useLocale() as AppLocale;
  const ctx = useWhatsAppContacts();
  const contacts = overrideContacts ?? ctx.contacts;
  const mode = overrideMode ?? ctx.mode;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [lastContactId, setLastContactId] = useState<string | null>(null);
  const [rrIndex, setRrIndex] = useState(0);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAST_CONTACT_KEY);
      if (saved) setLastContactId(saved);
      const savedRr = Number.parseInt(
        window.localStorage.getItem(ROUND_ROBIN_KEY) ?? "0",
        10
      );
      if (Number.isInteger(savedRr) && savedRr >= 0) setRrIndex(savedRr);
    } catch {
      // Abaikan bila localStorage tidak tersedia
    }
  }, []);

  const message =
    customMessage?.trim() || buildContextWhatsAppMessage(context, locale);
  const buttonLabel = label || t("label");

  // Tentukan mode: 0 kontak -> /kontak; chooser >=2 -> picker; first / round_robin / 1 kontak -> wa.me langsung
  if (contacts.length === 0 && variant === "fab") return null;

  const selection = selectWhatsAppContact(contacts, mode, rrIndex);
  const isDirect = selection.action === "direct";
  const isPicker = selection.action === "picker";
  const directHref = isDirect
    ? buildWaLink(selection.contact.number, message)
    : null;
  if (isDirect && !directHref) return null;

  const displayLabel = contacts.length === 0 ? label || t("fallbackContact") : buttonLabel;
  const handleDirectClick =
    isDirect && mode === "round_robin" && contacts.length >= 2
      ? () => {
          const next = selection.nextIndex;
          setRrIndex(next);
          try {
            window.localStorage.setItem(ROUND_ROBIN_KEY, String(next));
          } catch {
            // Abaikan
          }
        }
      : undefined;
  const handleClick = isPicker
    ? (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault();
        setPickerOpen(true);
      }
    : undefined;

  const icon =
    variant === "fab" ? (
      <>
        <span
          aria-hidden="true"
          className="vcom-pulse-ring pointer-events-none absolute inset-0 rounded-full border-2 border-[#16a34a]"
        />
        <Headset className="relative h-6 w-6 shrink-0" aria-hidden="true" />
      </>
    ) : (
      <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
    );

  const inner =
    variant === "fab" ? (
      <>
        {icon}
        <span className="sr-only">{t("ariaLabel")}</span>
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
        onClick={handleDirectClick}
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
