"use client";

import { useAdminPath } from "@/components/admin/admin-surface-context";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AdminAuditLogRow } from "@/features/admin/types";
import { formatOrderDateTime } from "@/features/orders/utils";

type Props = {
  items: AdminAuditLogRow[];
  total: number;
  page: number;
  pageSize: number;
  actors: { id: string; name: string }[];
  filters: {
    action: string;
    entityType: string;
    actorId: string;
    dateFrom: string;
    dateTo: string;
  };
};

export function AuditLogsClient({
  items,
  total,
  page,
  pageSize,
  actors,
  filters,
}: Props) {
  const toAdmin = useAdminPath();
  const router = useRouter();
  const [action, setAction] = useState(filters.action);
  const [entityType, setEntityType] = useState(filters.entityType);
  const [actorId, setActorId] = useState(filters.actorId);
  const [dateFrom, setDateFrom] = useState(filters.dateFrom);
  const [dateTo, setDateTo] = useState(filters.dateTo);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function applyFilters(nextPage = 1) {
    const qs = new URLSearchParams();
    if (action.trim()) qs.set("action", action.trim());
    if (entityType !== "all") qs.set("entityType", entityType);
    if (actorId !== "all") qs.set("actorId", actorId);
    if (dateFrom) qs.set("dateFrom", dateFrom);
    if (dateTo) qs.set("dateTo", dateTo);
    if (nextPage > 1) qs.set("page", String(nextPage));
    router.push(toAdmin(`/log-audit${qs.toString() ? `?${qs.toString()}` : ""}`));
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1">
            <Label htmlFor="al-action">Aksi</Label>
            <Input
              id="al-action"
              placeholder="rfq_quoted, order_..."
              value={action}
              onChange={(e) => setAction(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="al-entity">Entitas</Label>
            <select
              id="al-entity"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="all">Semua Entitas</option>
              <option value="rfq">RFQ</option>
              <option value="order">Pesanan</option>
              <option value="delivery_zone">Zona Pengantaran</option>
              <option value="product">Produk</option>
              <option value="category">Kategori</option>
              <option value="app_settings">Pengaturan</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="al-actor">Aktor</Label>
            <select
              id="al-actor"
              value={actorId}
              onChange={(e) => setActorId(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="all">Semua Admin</option>
              {actors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="al-from">Dari Tanggal</Label>
            <Input
              id="al-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="al-to">Sampai Tanggal</Label>
            <Input
              id="al-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant="primary"
              size="md"
              className="w-full"
              onClick={() => applyFilters(1)}
            >
              Terapkan
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Waktu</th>
              <th className="px-4 py-3">Aktor</th>
              <th className="px-4 py-3">Aksi</th>
              <th className="px-4 py-3">Entitas</th>
              <th className="px-4 py-3">Ringkasan</th>
              <th className="px-4 py-3 text-right">Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  Belum ada catatan audit yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.id} className="align-top hover:bg-muted/20">
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                    {formatOrderDateTime(row.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {row.actorName ?? "Sistem"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{row.action}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="font-mono">{row.entityType}</span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p>{row.summary}</p>
                    {expandedId === row.id ? (
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded-lg bg-muted/40 p-2">
                          <p className="mb-1 text-[11px] font-semibold">
                            Sebelum
                          </p>
                          <pre className="overflow-x-auto text-[11px]">
                            {JSON.stringify(row.beforeData ?? null, null, 2)}
                          </pre>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <p className="mb-1 text-[11px] font-semibold">
                            Sesudah
                          </p>
                          <pre className="overflow-x-auto text-[11px]">
                            {JSON.stringify(row.afterData ?? null, null, 2)}
                          </pre>
                        </div>
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setExpandedId(expandedId === row.id ? null : row.id)
                      }
                    >
                      {expandedId === row.id ? "Tutup" : "JSON"}
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          Total {total} entri (halaman {page} dari {totalPages})
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => applyFilters(page - 1)}
          >
            Sebelumnya
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => applyFilters(page + 1)}
          >
            Berikutnya
          </Button>
        </div>
      </div>
    </div>
  );
}
