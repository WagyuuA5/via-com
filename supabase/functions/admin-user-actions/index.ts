// Supabase Edge Function: admin-user-actions (Deno)
// Menuntaskan anonimisasi akun pada auth.users TANPA SUPABASE_SERVICE_ROLE_KEY di Next.js.
// Wajib dipanggil dengan JWT admin terverifikasi (is_admin() + aal2).
// DILARANG keras menggunakan auth.admin.deleteUser() agar integritas FK transaksi tetap utuh.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function corsHeaders(origin: string | null): Record<string, string> {
  // CORS hanya mengizinkan host admin (ADMIN_URL), bukan host publik
  const allowed = (Deno.env.get("ADMIN_URL") ?? "https://admin.v-com.id")
    .trim()
    .replace(/\/+$/, "");
  const allowOrigin =
    origin &&
    (origin === allowed ||
      origin === "http://admin.localhost:3000" ||
      origin === "http://admin.localhost:3005")
      ? origin
      : allowed;
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, content-type, apikey",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req.headers.get("origin"));

  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 204, headers });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers,
    });
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const jwt = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!jwt) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers,
    });
  }

  const jwtClaims = decodeJwtPayload(jwt);
  if (!jwtClaims || jwtClaims.aal !== "aal2") {
    return new Response(
      JSON.stringify({ error: "Forbidden: sesi admin wajib MFA (aal2)" }),
      { status: 403, headers }
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ error: "Server configuration missing" }),
      { status: 500, headers }
    );
  }

  // 1. Verifikasi pemanggil memakai JWT pemanggil + RPC is_admin()
  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user: callerUser },
    error: callerErr,
  } = await callerClient.auth.getUser(jwt);

  if (callerErr || !callerUser) {
    return new Response(JSON.stringify({ error: "Invalid JWT" }), {
      status: 401,
      headers,
    });
  }

  const { data: isAdmin, error: adminErr } = await callerClient.rpc("is_admin");
  if (adminErr || isAdmin !== true) {
    return new Response(
      JSON.stringify({ error: "Forbidden: bukan admin terverifikasi" }),
      { status: 403, headers }
    );
  }

  // 2. Parse body
  let body: { action?: string; userId?: string };
  try {
    body = (await req.json()) as { action?: string; userId?: string };
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers,
    });
  }

  if (body.action !== "finalize_anonymization") {
    return new Response(JSON.stringify({ error: "Aksi tidak didukung" }), {
      status: 400,
      headers,
    });
  }

  const targetUserId = (body.userId ?? "").trim();
  if (!UUID_RE.test(targetUserId)) {
    return new Response(JSON.stringify({ error: "userId tidak valid" }), {
      status: 400,
      headers,
    });
  }

  if (targetUserId === callerUser.id) {
    return new Response(
      JSON.stringify({ error: "Admin tidak dapat memfinalisasi akun sendiri" }),
      { status: 400, headers }
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 3. Verifikasi profil target: bukan admin & SUDAH teranonimisasi di public.profiles
  const { data: targetProfile, error: profErr } = await adminClient
    .from("profiles")
    .select("id, role, anonymized_at")
    .eq("id", targetUserId)
    .maybeSingle();

  if (profErr || !targetProfile) {
    return new Response(JSON.stringify({ error: "Profil target tidak ditemukan" }), {
      status: 404,
      headers,
    });
  }

  if (targetProfile.role === "admin") {
    return new Response(
      JSON.stringify({ error: "Forbidden: akun admin tidak dapat dijadikan target" }),
      { status: 403, headers }
    );
  }

  if (!targetProfile.anonymized_at) {
    return new Response(
      JSON.stringify({
        error: "Data publik pengguna belum dianonimisasi terlebih dahulu",
      }),
      { status: 400, headers }
    );
  }

  // Wajib ada permintaan privasi tipe delete berstatus in_review atau done
  const { data: reqRows } = await adminClient
    .from("privacy_requests")
    .select("id, status")
    .eq("user_id", targetUserId)
    .eq("type", "delete")
    .in("status", ["in_review", "done"])
    .limit(1);

  if (!reqRows || reqRows.length === 0) {
    return new Response(
      JSON.stringify({
        error: "Tidak ada permintaan penghapusan (in_review/done) yang sah",
      }),
      { status: 400, headers }
    );
  }

  // 4. Cek status auth.users saat ini (idempoten)
  const { data: targetAuth, error: authGetErr } =
    await adminClient.auth.admin.getUserById(targetUserId);

  if (authGetErr || !targetAuth?.user) {
    return new Response(JSON.stringify({ error: "Akun auth tidak ditemukan" }), {
      status: 404,
      headers,
    });
  }

  const anonymizedEmail = `deleted+${targetUserId}@invalid.local`;
  if (targetAuth.user.email === anonymizedEmail) {
    return new Response(
      JSON.stringify({ ok: true, alreadyFinalized: true, email: anonymizedEmail }),
      { status: 200, headers }
    );
  }

  // 5. Lepas faktor MFA bila ada
  const { data: factorsData } = await adminClient.auth.admin.mfa.listFactors({
    userId: targetUserId,
  });
  for (const factor of factorsData?.factors ?? []) {
    await adminClient.auth.admin.mfa.deleteFactor({
      id: factor.id,
      userId: targetUserId,
    });
  }

  // 6. Ganti email, kosongkan metadata, acak password, dan ban jangka panjang (TANPA deleteUser!)
  const randomPassword = `${crypto.randomUUID()}-${crypto.randomUUID()}-Aa1!`;
  const { error: updErr } = await adminClient.auth.admin.updateUserById(
    targetUserId,
    {
      email: anonymizedEmail,
      email_confirm: true,
      password: randomPassword,
      user_metadata: {},
      app_metadata: { anonymized: true },
      ban_duration: "876000h",
    }
  );

  if (updErr) {
    return new Response(
      JSON.stringify({ error: "Gagal memperbarui akun auth target" }),
      { status: 500, headers }
    );
  }

  // 7. Catat audit log admin
  await adminClient.from("admin_audit_logs").insert({
    actor_id: callerUser.id,
    action: "privacy.finalize_auth_anonymization",
    entity_type: "auth.users",
    entity_id: targetUserId,
    summary: `Menuntaskan anonimisasi akun auth ${targetUserId} (${anonymizedEmail})`,
    before_state: { email_redacted: true },
    after_state: { email: anonymizedEmail, banned: true },
  });

  return new Response(
    JSON.stringify({ ok: true, alreadyFinalized: false, email: anonymizedEmail }),
    { status: 200, headers }
  );
});
