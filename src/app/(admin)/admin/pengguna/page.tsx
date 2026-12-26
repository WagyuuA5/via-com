import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminInvitationsCard } from "@/features/admin/components/admin-invitations-card";
import { requireAdmin } from "@/features/admin/guard";
import {
  listAdminInvitations,
  listAdminUsers,
} from "@/features/admin/queries-9c";
import { formatOrderDateTime } from "@/features/orders/utils";
import { adminPath } from "@/lib/surface";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const ctx = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const role = typeof sp.role === "string" ? sp.role : "all";
  const page =
    typeof sp.page === "string" ? Math.max(1, Number(sp.page) || 1) : 1;

  const [{ rows, total, pageSize }, invitations] = await Promise.all([
    listAdminUsers({ q, role, page }),
    listAdminInvitations(),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengguna & Undangan Admin"
        description="Buat undangan admin sekali pakai (24 jam, wajib MFA), lihat profil pelanggan & pengelola, serta kelola perubahan peran."
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Pengguna" },
        ]}
      />

      <AdminInvitationsCard
        invitations={invitations}
        currentAal={ctx.aal}
        securityHref={adminPath("/keamanan")}
      />

      <form className="flex flex-wrap items-center gap-2" method="get">
        <Input
          name="q"
          defaultValue={q}
          placeholder="Cari nama, email, atau perusahaan..."
          className="max-w-sm"
        />
        <select
          name="role"
          defaultValue={role}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">Semua Peran</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
        <Button type="submit" size="sm">
          Filter
        </Button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Pengguna</th>
              <th className="px-4 py-3">Perusahaan</th>
              <th className="px-4 py-3">Peran</th>
              <th className="px-4 py-3">Keamanan</th>
              <th className="px-4 py-3">Login Terakhir</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  Tidak ada pengguna yang cocok.
                </td>
              </tr>
            ) : (
              rows.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{u.full_name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{u.company_name ?? "-"}</td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={u.role === "admin" ? "default" : "secondary"}
                    >
                      {u.role}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="mr-2">
                      Email: {u.email_confirmed_at ? "✓" : "✗"}
                    </span>
                    <span>MFA: {u.has_verified_mfa ? "✓" : "✗"}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {u.last_sign_in_at
                      ? formatOrderDateTime(u.last_sign_in_at)
                      : "-"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button asChild size="sm" variant="outline">
                      <Link href={adminPath(`/pengguna/${u.id}`)}>Detail</Link>
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Halaman {page} dari {totalPages} ({total} pengguna)
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild size="sm" variant="outline">
                <Link href={adminPath(`/pengguna?page=${page - 1}`)}>
                  Sebelumnya
                </Link>
              </Button>
            )}
            {page < totalPages && (
              <Button asChild size="sm" variant="outline">
                <Link href={adminPath(`/pengguna?page=${page + 1}`)}>
                  Berikutnya
                </Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
