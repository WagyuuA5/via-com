import { createHmac } from "node:crypto";

/**
 * Menghitung hash deterministik dari alamat IP klien dengan garam rahasia server.
 * Khusus server-side; tidak pernah menyimpan atau mengembalikan IP mentah.
 */
export function computeClientIpHash(ip: string, salt: string): string {
  const cleanIp = ip.trim().split(",")[0]?.trim() || "unknown";
  const effectiveSalt = salt.trim() || "vcom-dev-warranty-salt-change-in-prod";
  return createHmac("sha256", effectiveSalt)
    .update(cleanIp)
    .digest("hex")
    .slice(0, 32);
}
