"use client";

import { useEffect, useState } from "react";

type GoogleMapsEmbedProps = {
  src: string;
  title: string;
};

/**
 * Memuat iframe Google Maps gratis secara defer setelah hidrasi agar tidak
 * memblokir event `load` halaman maupun menambah LCP/TBT.
 */
export function GoogleMapsEmbed({ src, title }: GoogleMapsEmbedProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 150);
    return () => window.clearTimeout(id);
  }, []);

  if (!ready) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-surface-muted text-xs text-muted-foreground">
        {title}
      </div>
    );
  }

  return (
    <iframe
      title={title}
      src={src}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      className="h-full w-full border-0"
    />
  );
}
