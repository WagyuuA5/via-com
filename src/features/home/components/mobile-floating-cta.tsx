"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { Button } from "@/components/ui/button";
import { WhatsAppContactButton } from "@/components/user/whatsapp-contact-button";
import { cn } from "@/lib/utils";

type MobileFloatingCtaProps = {
  quoteLabel: string;
  whatsappLabel: string;
};

/**
 * Bilah CTA mengambang di HP setelah melewati hero.
 * Diposisikan di atas bottom navigation (bottom-[72px]) agar tidak pernah menutupi nav.
 */
export function MobileFloatingCta({
  quoteLabel,
  whatsappLabel,
}: MobileFloatingCtaProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        // Tampil hanya setelah sentinel hero melewati bagian atas viewport
        setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div
        ref={sentinelRef}
        aria-hidden="true"
        className="pointer-events-none h-px w-full"
      />
      <div
        aria-hidden={!visible}
        className={cn(
          "fixed inset-x-3 bottom-[72px] z-30 transition-[transform,opacity,visibility] duration-200 lg:hidden",
          visible
            ? "visible pointer-events-auto translate-y-0 opacity-100"
            : "invisible pointer-events-none translate-y-3 opacity-0"
        )}
      >
        <div className="vcom-elev-3 flex items-center gap-2 rounded-2xl border border-border bg-background/95 p-2 backdrop-blur-md">
          <Button
            variant="primary"
            size="sm"
            asChild
            className="min-h-[44px] flex-1"
          >
            <Link href="/penawaran" tabIndex={visible ? 0 : -1}>
              <span>{quoteLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <WhatsAppContactButton
            variant="outline"
            size="sm"
            context={{ type: "general" }}
            label={whatsappLabel}
            className="min-h-[44px] shrink-0"
          />
        </div>
      </div>
    </>
  );
}
