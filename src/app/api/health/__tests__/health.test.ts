import { describe, expect, it, vi } from "vitest";
import { buildHealthResponse } from "@/app/api/health/route";
import { formatServerErrorLog } from "@/lib/logging";

describe("GET /api/health", () => {
  it("mengembalikan 200 dengan Cache-Control: no-store saat DB sehat", async () => {
    const res = await buildHealthResponse(async () => true, 500);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe("ok");
    expect(body.db).toBe("ok");
    expect(typeof body.time).toBe("string");
    // Tidak boleh membocorkan versi atau detail internal
    expect(Object.keys(body).sort()).toEqual(["db", "status", "time"]);
  });

  it("mengembalikan 503 tanpa detail error internal saat DB gagal", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await buildHealthResponse(async () => false, 500);
    errSpy.mockRestore();

    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe("degraded");
    expect(body.db).toBe("error");
    expect(Object.keys(body).sort()).toEqual(["db", "status", "time"]);
  });

  it("mengembalikan 503 saat probe melempar pengecualian atau timeout", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const errRes = await buildHealthResponse(async () => {
      throw new Error("secret postgres connection string");
    }, 500);
    expect(errRes.status).toBe(503);
    const errBody = await errRes.text();
    expect(errBody).not.toContain("secret postgres");

    const timeoutRes = await buildHealthResponse(
      () => new Promise<boolean>(() => {}),
      30
    );
    expect(timeoutRes.status).toBe(503);

    errSpy.mockRestore();
  });

  it("formatServerErrorLog hanya memuat field terstruktur tanpa PII", () => {
    const raw = formatServerErrorLog({
      route: "/api/health",
      code: "db_unavailable",
      digest: "abc123",
    });
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    expect(parsed.level).toBe("error");
    expect(parsed.route).toBe("/api/health");
    expect(parsed.code).toBe("db_unavailable");
    expect(parsed.digest).toBe("abc123");
    expect(typeof parsed.time).toBe("string");
  });
});
