import { adminPath } from "@/lib/surface";
import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireAdmin } from "@/features/admin/guard";
import { listAdminContactMessages } from "@/features/admin/queries-9c";
import { MessagesClient } from "@/features/admin/components/messages-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const page = typeof sp.page === "string" ? Math.max(1, Number(sp.page) || 1) : 1;

  const { rows } = await listAdminContactMessages({
    q,
    status: status || undefined,
    page,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pesan Kontak"
        description="Daftar bawaan menyaring spam. Kelola status dibaca, arsip, spam, dan balas lewat email atau WhatsApp."
        breadcrumbs={[{ label: "Dashboard", href: adminPath("/") }, { label: "Pesan Kontak" }]}
      />

      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "", label: "Aktif (Non-Spam)" },
          { key: "new", label: "Baru" },
          { key: "read", label: "Dibaca" },
          { key: "archived", label: "Arsip" },
          { key: "spam", label: "Spam" },
          { key: "all", label: "Semua" },
        ].map((tab) => (
          <Button
            key={tab.key || "default"}
            asChild
            size="sm"
            variant={status === tab.key ? "primary" : "outline"}
          >
            <Link href={tab.key ? adminPath(`/pesan?status=${tab.key}`) : adminPath("/pesan")}>
              {tab.label}
            </Link>
          </Button>
        ))}
      </div>

      <form className="flex gap-2" method="get">
        {status && <input type="hidden" name="status" value={status} />}
        <Input
          name="q"
          defaultValue={q}
          placeholder="Cari nama, email, atau subjek..."
          className="max-w-sm"
        />
        <Button type="submit" size="sm">
          Cari
        </Button>
      </form>

      <MessagesClient rows={rows} />
    </div>
  );
}
