"use client";

import type { ReactNode } from "react";

type ThemeProviderProps = {
  children: ReactNode;
  attribute?: string;
  defaultTheme?: string;
  enableSystem?: boolean;
  disableTransitionOnChange?: boolean;
};

/**
 * Mode gelap ditunda pasca rilis v1.0.0 (lihat docs/FINAL_AUDIT.md #22).
 * Tidak menyuntikkan skrip inline next-themes agar bebas race hidrasi React 19 (#418) & bersih CSP.
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
  return <>{children}</>;
}
