import { adminPath } from "@/lib/surface";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminUserActivity, listAdminUsers } from "@/features/admin/queries-9c";
import { UserRoleClient } from "@/features/admin/components/user-role-client";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireAdmin();
  const { id } = await params;

  const [{ rows }, activity] = await Promise.all([
    listAdminUsers({ page: 1, pageSize: 100 }),
    getAdminUserActivity(id),
  ]);
  const user = rows.find((u) => u.id === id);
  if (!user) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={user.full_name}
        description={`${user.email} · Peran: ${user.role}`}
        breadcrumbs={[
          { label: "Dashboard", href: adminPath("/") },
          { label: "Pengguna", href: adminPath("/pengguna") },
          { label: user.full_name },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ringkasan Aktivitas (Hanya Baca)</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">RFQ</p>
                <p className="text-xl font-bold tabular-nums">{activity.rfqs.length}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Pesanan</p>
                <p className="text-xl font-bold tabular-nums">{activity.orders.length}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Tiket Servis</p>
                <p className="text-xl font-bold tabular-nums">{activity.tickets.length}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Garansi</p>
                <p className="text-xl font-bold tabular-nums">{activity.warranties.length}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <UserRoleClient
            userId={user.id}
            currentRole={user.role as "user" | "admin"}
            emailConfirmed={Boolean(user.email_confirmed_at)}
            hasVerifiedMfa={Boolean(user.has_verified_mfa)}
            isSelf={ctx.userId === user.id}
          />
        </div>
      </div>
    </div>
  );
}
