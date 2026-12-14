import Image from "next/image";
import { cn } from "@/lib/utils";

export type MarqueeLogoItem = {
  id: string;
  name: string;
  logoUrl: string;
  url?: string | null;
};

type MarqueeProps = {
  items: MarqueeLogoItem[];
  className?: string;
  ariaLabel?: string;
};

/**
 * Marquee logo klien (CSS murni, jeda saat hover & focus, otomatis disembunyikan bila kosong).
 */
export function Marquee({
  items,
  className,
  ariaLabel = "Logo klien perusahaan",
}: MarqueeProps) {
  if (items.length === 0) {
    return null;
  }

  const renderLogo = (item: MarqueeLogoItem, duplicate = false) => {
    const content = (
      <div className="flex h-16 min-w-[140px] items-center justify-center rounded-xl border border-border bg-card px-5 py-2.5">
        <Image
          src={item.logoUrl}
          alt={duplicate ? "" : item.name}
          width={120}
          height={40}
          className="max-h-9 w-auto object-contain opacity-80 transition-opacity hover:opacity-100"
        />
      </div>
    );

    if (item.url && !duplicate) {
      return (
        <a
          key={item.id}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none rounded-xl"
          aria-label={item.name}
        >
          {content}
        </a>
      );
    }

    return (
      <div
        key={duplicate ? `${item.id}-dup` : item.id}
        aria-hidden={duplicate || undefined}
        className="shrink-0"
      >
        {content}
      </div>
    );
  };

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={cn("vcom-marquee relative overflow-hidden py-1", className)}
    >
      <div className="vcom-marquee-track gap-4">
        <div className="flex shrink-0 items-center gap-4">
          {items.map((item) => renderLogo(item, false))}
        </div>
        <div className="flex shrink-0 items-center gap-4" aria-hidden="true">
          {items.map((item) => renderLogo(item, true))}
        </div>
      </div>
    </div>
  );
}
