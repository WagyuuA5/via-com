"use client";

import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { env } from "@/lib/env";

export function WhatsAppFab({ whatsappNumber }: { whatsappNumber?: string }) {
  const t = useTranslations("whatsapp");
  const raw = whatsappNumber?.trim() ? whatsappNumber : env.whatsappNumber;
  const cleanPhone = raw.replace(/\D/g, "");

  if (!cleanPhone) {
    return null;
  }

  const href = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
    t("prefill")
  )}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed right-4 bottom-20 z-30 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-transform duration-150 hover:scale-[1.02] hover:bg-[#166534] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none lg:right-6 lg:bottom-6"
    >
      <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="sr-only sm:hidden">{t("ariaLabel")}</span>
      <span className="hidden sm:inline">{t("label")}</span>
    </a>
  );
}
