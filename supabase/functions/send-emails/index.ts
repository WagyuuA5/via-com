// Supabase Edge Function: send-emails (Deno)
// Dipicu tiap menit oleh pg_cron + pg_net dengan header rahasia x-cron-secret dari Vault.
// Tidak mencatat isi email atau API key ke log.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { verifyCronSecret } from "../_shared/guards.ts";
import { ResendEmailProvider } from "./provider.ts";
import { renderEmailTemplate } from "./templates/render.ts";

interface OutboxRow {
  id: string;
  template: string;
  to_email: string;
  locale: string;
  payload: Record<string, unknown>;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method Not Allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", Allow: "POST" },
    });
  }

  const guard = verifyCronSecret(
    req.headers.get("x-cron-secret"),
    Deno.env.get("EMAIL_CRON_SECRET")
  );
  if (!guard.ok) {
    return new Response(JSON.stringify({ error: guard.reason ?? "Unauthorized" }), {
      status: guard.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const resendApiKey = (Deno.env.get("RESEND_API_KEY") ?? "").trim();
  const emailFrom = (Deno.env.get("EMAIL_FROM") ?? "V-com <notifikasi@v-com.id>").trim();
  const siteUrl = (Deno.env.get("SITE_URL") ?? "https://v-com.id").trim();
  const adminUrl = (Deno.env.get("ADMIN_URL") ?? "").trim() || undefined;

  if (!supabaseUrl || !serviceRoleKey || !resendApiKey) {
    return new Response(
      JSON.stringify({ error: "Email worker secrets not configured" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const provider = new ResendEmailProvider(resendApiKey, emailFrom);

  const { data: rows, error: claimErr } = await supabase.rpc("claim_email_batch", {
    p_limit: 20,
  });

  if (claimErr) {
    return new Response(JSON.stringify({ error: "claim_failed" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const batch = (rows ?? []) as OutboxRow[];
  let sent = 0;
  let failed = 0;

  for (const row of batch) {
    try {
      const rendered = renderEmailTemplate(
        row.template,
        row.locale,
        row.payload ?? {},
        siteUrl,
        adminUrl
      );
      await provider.send({
        to: row.to_email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
      await supabase.rpc("mark_email_sent", { p_id: row.id });
      sent += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "send_failed";
      await supabase.rpc("mark_email_failed", {
        p_id: row.id,
        p_error: msg.slice(0, 300),
      });
      failed += 1;
    }
  }

  return new Response(
    JSON.stringify({ claimed: batch.length, sent, failed }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
});
