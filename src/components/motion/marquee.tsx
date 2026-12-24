import Image from "next/image";
import { cn } from "@/lib/utils";

export type MarqueeLogoItem = {
  id: string;
  name: string;
  logoUrl?: string | null;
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

  // Ulangi daftar agar track setengahnya selalu cukup lebar (>= 6 kartu) untuk animasi tanpa putus di layar lebar
  const repeats = Math.max(1, Math.ceil(6 / items.length));
  const halfTrack: Array<{ item: MarqueeLogoItem; copyIdx: number }> = [];
  for (let c = 0; c < repeats; c += 1) {
    for (const item of items) {
      halfTrack.push({ item, copyIdx: c });
    }
  }

  const renderLogo = (
    item: MarqueeLogoItem,
    keySuffix: string,
    isDuplicate: boolean
  ) => {
    const hasLogo = Boolean(item.logoUrl && item.logoUrl.trim().length > 0);
    const content = (
      <div className="flex h-16 min-w-[156px] items-center justify-center rounded-2xl border border-border/80 bg-card px-5 py-2.5 shadow-2xs transition-all duration-200 hover:border-primary/35">
        {hasLogo ? (
          <Image
            src={item.logoUrl!}
            alt={isDuplicate ? "" : item.name}
            width={120}
            height={40}
            className="max-h-9 w-auto object-contain opacity-75 grayscale transition-all duration-200 hover:opacity-100 hover:grayscale-0"
          />
        ) : (
          <span className="max-w-[180px] truncate text-sm font-bold tracking-tight text-slate-600 transition-colors hover:text-[#0d6efd]">
            {item.name}
          </span>
        )}
      </div>
    );

    if (item.url && !isDuplicate) {
      return (
        <a
          key={`${item.id}-${keySuffix}`}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={item.name}
        >
          {content}
        </a>
      );
    }

    return (
      <div
        key={`${item.id}-${keySuffix}`}
        aria-hidden={isDuplicate || undefined}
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
      className={cn(
        "vcom-marquee relative overflow-hidden py-1 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]",
        className
      )}
    >
      <div className="vcom-marquee-track gap-4">
        <div className="flex shrink-0 items-center gap-4">
          {halfTrack.map(({ item, copyIdx }) =>
            renderLogo(item, `a-${copyIdx}`, copyIdx > 0)
          )}
        </div>
        <div className="flex shrink-0 items-center gap-4" aria-hidden="true">
          {halfTrack.map(({ item, copyIdx }) =>
            renderLogo(item, `b-${copyIdx}`, true)
          )}
        </div>
      </div>
    </div>
  );
}
