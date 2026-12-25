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
 * Marquee logo mitra "Dipercaya Oleh — Mitra Kami" (Fase 21):
 * - HANYA menampilkan logo bergambar (tanpa teks nama, angka, atau tautan portofolio).
 * - Berputar terus dari kanan ke kiri tanpa putus dan 0 lompatan (2 track identik dengan padding kanan setara gap).
 * - Menggandakan daftar secukupnya (>= 10 item per setengah track) agar layar lebar selalu penuh; salinan diberi aria-hidden.
 * - Abu-abu saat diam (grayscale), kembali ke warna asli penuh saat hover/fokus.
 * - Tinggi visual seimbang untuk rasio logo lebar maupun bertumpuk.
 * - Tepi kiri-kanan memudar, jeda saat hover/fokus, diam bila prefers-reduced-motion, murni CSS transform.
 */
export function Marquee({
  items,
  className,
  ariaLabel = "Logo mitra kami",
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
        className="h-auto max-h-[34px] w-auto max-w-[128px] shrink-0 object-contain opacity-80 brightness-75 contrast-125 grayscale transition-[filter,opacity] duration-200 select-none group-hover:opacity-100 group-hover:brightness-100 group-hover:contrast-100 group-hover:grayscale-0 group-focus-visible:opacity-100 group-focus-visible:brightness-100 group-focus-visible:contrast-100 group-focus-visible:grayscale-0 md:max-h-[44px] md:max-w-[164px]"
      />
    );

    if (item.url && !isDuplicate) {
      return (
        <a
          key={`${item.id}-${keySuffix}`}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex h-12 shrink-0 items-center justify-center rounded-lg px-2 py-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:h-14"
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
        className="group flex h-12 shrink-0 items-center justify-center px-2 py-1 md:h-14"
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
        "vcom-marquee relative overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]",
        className
      )}
    >
      <div className="vcom-marquee-track">
        <div className="flex shrink-0 items-center gap-10 pr-10 md:gap-14 md:pr-14">
          {halfTrack.map(({ item, copyIdx }) =>
            renderLogo(item, `a-${copyIdx}`, copyIdx > 0)
          )}
        </div>
        <div
          className="flex shrink-0 items-center gap-10 pr-10 md:gap-14 md:pr-14"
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
