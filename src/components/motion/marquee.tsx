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
 * Marquee logo klien "Dipercaya oleh" (Fase 20):
 * - HANYA menampilkan logo bergambar (tanpa teks nama, angka, atau kartu teks).
 * - Berputar terus dari kanan ke kiri tanpa putus dan 0 lompatan (2 track identik dengan padding kanan setara gap).
 * - Menggandakan daftar secukupnya (>= 10 item per setengah track) agar layar lebar selalu penuh; salinan diberi aria-hidden.
 * - Tinggi seragam: 36 px di HP (h-9), 48 px di desktop (md:h-12), rasio & warna asli, alt berisi nama perusahaan.
 * - Jeda saat hover/fokus, diam bila prefers-reduced-motion, murni CSS transform.
 */
export function Marquee({
  items,
  className,
  ariaLabel = "Logo mitra dan klien",
}: MarqueeProps) {
  const validItems = items.filter((item) =>
    Boolean(item.logoUrl && item.logoUrl.trim().length > 0)
  );

  if (validItems.length === 0) {
    return null;
  }

  // Gandakan secukupnya agar 1 setengah-track selalu melebihi lebar layar desktop (>= 10 logo)
  const repeats = Math.max(2, Math.ceil(10 / validItems.length));
  const halfTrack: Array<{ item: MarqueeLogoItem; copyIdx: number }> = [];
  for (let c = 0; c < repeats; c += 1) {
    for (const item of validItems) {
      halfTrack.push({ item, copyIdx: c });
    }
  }

  const renderLogo = (
    item: MarqueeLogoItem,
    keySuffix: string,
    isDuplicate: boolean
  ) => {
    const imgEl = (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.logoUrl!}
        alt={isDuplicate ? "" : item.name}
        loading="lazy"
        decoding="async"
        className="h-9 w-auto max-w-[180px] shrink-0 object-contain select-none md:h-12 md:max-w-[240px]"
      />
    );

    if (item.url && !isDuplicate) {
      return (
        <a
          key={`${item.id}-${keySuffix}`}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex shrink-0 items-center justify-center rounded-lg px-2 py-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={item.name}
        >
          {imgEl}
        </a>
      );
    }

    return (
      <div
        key={`${item.id}-${keySuffix}`}
        aria-hidden={isDuplicate ? "true" : undefined}
        className="flex shrink-0 items-center justify-center px-2 py-1"
      >
        {imgEl}
      </div>
    );
  };

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={cn(
        "vcom-marquee relative overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]",
        className
      )}
    >
      <div className="vcom-marquee-track">
        <div className="flex shrink-0 items-center gap-10 pr-10 md:gap-16 md:pr-16">
          {halfTrack.map(({ item, copyIdx }) =>
            renderLogo(item, `a-${copyIdx}`, copyIdx > 0)
          )}
        </div>
        <div
          className="flex shrink-0 items-center gap-10 pr-10 md:gap-16 md:pr-16"
          aria-hidden="true"
        >
          {halfTrack.map(({ item, copyIdx }) =>
            renderLogo(item, `b-${copyIdx}`, true)
          )}
        </div>
      </div>
    </div>
  );
}
