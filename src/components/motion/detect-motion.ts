export type MotionMode = "full" | "lite" | "reduced" | "off";

export type NavigatorHints = {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

export function detectMotionMode(options?: {
  prefersReduced?: boolean;
  search?: string;
  navigatorHints?: NavigatorHints;
}): MotionMode {
  try {
    const search =
      options?.search ??
      (typeof window !== "undefined" ? window.location.search : "");
    if (search && new URLSearchParams(search).get("motion") === "off") {
      return "off";
    }

    const prefersReduced =
      options?.prefersReduced ??
      (typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (prefersReduced) {
      return "reduced";
    }

    const nav: NavigatorHints =
      options?.navigatorHints ??
      (typeof navigator !== "undefined"
        ? (navigator as unknown as NavigatorHints)
        : {});

    const lowCpu =
      typeof nav.hardwareConcurrency === "number" &&
      nav.hardwareConcurrency > 0 &&
      nav.hardwareConcurrency <= 4;
    const lowMem =
      typeof nav.deviceMemory === "number" &&
      nav.deviceMemory > 0 &&
      nav.deviceMemory <= 4;
    const saveData = Boolean(nav.connection?.saveData);

    if (lowCpu || lowMem || saveData) {
      return "lite";
    }
  } catch {
    // Fallback aman bila API browser tidak tersedia
  }

  return "full";
}
