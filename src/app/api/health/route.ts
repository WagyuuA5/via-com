import type { NextResponse } from "next/server";
import { buildHealthResponse } from "@/lib/health";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(): Promise<NextResponse> {
  return buildHealthResponse();
}
