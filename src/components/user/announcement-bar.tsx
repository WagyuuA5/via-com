"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import type { AnnouncementBarBlock } from "@/lib/site-content";

const DISMISS_PREFIX = "vcom_announcement_dismissed_";

export function AnnouncementBar({
  banner,
}: {
  banner: AnnouncementBarBlock | null;
}) {
  const [dismissed, setDismissed] = useState(false);

  const storageKey = banner?.text
    ? `${DISMISS_PREFIX}${banner.text.slice(0, 40)}`
    : null;

  useEffect(() => {
    if (!storageKey) return;
    try {
      if (window.localStorage.getItem(storageKey) === "1") {
        setDismissed(true);
      }
    } catch {
      // Abaikan
    }
  }, [storageKey]);

  if (!banner || !banner.enabled || !banner.text.trim() || dismissed) {
    return null;
  }

  const link = banner.link?.trim() || null;
  const isExternal = Boolean(link && /^https?:\/\//i.test(link));

  function handleDismiss() {
    setDismissed(true);
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, "1");
      } catch {
        // Abaikan
      }
    }
  }

  return (
    <div
      role="region"
      aria-label="Pengumuman"
      className="vcom-fade-up border-b border-primary/20 bg-primary text-primary-foreground"
    >
      <div className="vcom-container flex items-center justify-between gap-3 py-2 text-xs sm:text-sm">
        <div className="flex-1 text-center font-medium">
          {link ? (
            isExternal ? (
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-4 hover:underline"
              >
                {banner.text}
              </a>
            ) : (
              <Link href={link} className="underline-offset-4 hover:underline">
                {banner.text}
              </Link>
            )
          ) : (
            <span>{banner.text}</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup pengumuman"
          className="inline-flex min-h-[36px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-primary-foreground/85 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
