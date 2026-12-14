"use client";

import { useEffect } from "react";
import { detectMotionMode } from "./detect-motion";

export { detectMotionMode, type MotionMode } from "./detect-motion";

export function MotionProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const apply = () => {
      try {
        const mode = detectMotionMode();
        document.documentElement.dataset.motion = mode;
      } catch {
        // Abaikan bila gagal
      }
    };

    apply();

    let mq: MediaQueryList | null = null;
    try {
      mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", apply);
    } catch {
      // Abaikan
    }

    return () => {
      try {
        mq?.removeEventListener("change", apply);
      } catch {
        // Abaikan
      }
    };
  }, []);

  return <>{children}</>;
}
