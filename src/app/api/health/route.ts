import { NextResponse } from "next/server";
import { hasSupabaseEnv } from "@/lib/env";
import { logServerError } from "@/lib/logging";
import { createPublicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const HEALTH_TIMEOUT_MS = 3_000;
const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

export type DbHealthProbe = () => Promise<boolean>;

async function defaultDbProbe(): Promise<boolean> {
  if (!hasSupabaseEnv()) return false;
  const supabase = createPublicClient();
  const { error } = await supabase
    .from("categories")
    .select("id", { head: true, count: "exact" })
    .limit(1);
  return !error;
}

export async function buildHealthResponse(
  probe: DbHealthProbe = defaultDbProbe,
  timeoutMs = HEALTH_TIMEOUT_MS
): Promise<NextResponse> {
  const time = new Date().toISOString();

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const ok = await Promise.race<boolean>([
      probe(),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      }),
    ]);

    if (ok) {
      return NextResponse.json(
        { status: "ok", db: "ok", time },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    logServerError({ route: "/api/health", code: "db_unavailable" });
    return NextResponse.json(
      { status: "degraded", db: "error", time },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  } catch {
    logServerError({ route: "/api/health", code: "health_probe_exception" });
    return NextResponse.json(
      { status: "degraded", db: "error", time },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function GET(): Promise<NextResponse> {
  return buildHealthResponse();
}
