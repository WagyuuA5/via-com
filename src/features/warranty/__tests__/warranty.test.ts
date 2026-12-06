import { describe, expect, it } from "vitest";
import { computeClientIpHash } from "../hash";
import {
  evaluateWarrantyIsActive,
  isValidSerialFormat,
  normalizeSerialNumber,
} from "../schemas";

describe("Warranty validation, client hashing, and state evaluation", () => {
  it("normalizes and validates serial number format", () => {
    expect(normalizeSerialNumber("  demo-sn-1001 ")).toBe("DEMO-SN-1001");
    expect(isValidSerialFormat("DEMO-SN-1001")).toBe(true);
    expect(isValidSerialFormat("ab12")).toBe(false); // terlalu pendek (<5)
    expect(isValidSerialFormat("SN_INVALID@123")).toBe(false); // karakter tidak valid
    expect(isValidSerialFormat("A".repeat(41))).toBe(false); // terlalu panjang (>40)
  });

  it("produces deterministic client IP hash without leaking raw IP", () => {
    const rawIp = "203.0.113.42";
    const salt = "test-secret-salt-123";
    const h1 = computeClientIpHash(rawIp, salt);
    const h2 = computeClientIpHash("203.0.113.42, 10.0.0.1", salt);
    const hDiff = computeClientIpHash("198.51.100.9", salt);

    expect(h1).toBe(h2);
    expect(h1).not.toBe(hDiff);
    expect(h1).toHaveLength(32);
    expect(h1).not.toContain("203.0.113");
  });

  it("evaluates active vs expired warranty based on Jakarta date", () => {
    const refNow = new Date("2026-06-15T04:00:00Z"); // 2026-06-15 WIB
    expect(evaluateWarrantyIsActive("active", "2026-06-15", refNow)).toBe(true);
    expect(evaluateWarrantyIsActive("active", "2026-06-16", refNow)).toBe(true);
    expect(evaluateWarrantyIsActive("active", "2026-06-14", refNow)).toBe(false);
    expect(evaluateWarrantyIsActive("expired", "2027-01-01", refNow)).toBe(false);
  });
});
