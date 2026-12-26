import { notFound } from "next/navigation";
import { requireAdmin } from "@/features/admin/guard";
import { getAdminServiceTicketDetail } from "@/features/admin/queries-9c";
import { PrintTriggerButton } from "@/features/admin/components/print-trigger-button";
import { formatOrderDateTime } from "@/features/orders/utils";

export default async function AdminServiceReceiptPrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const detail = await getAdminServiceTicketDetail(id);
  if (!detail) notFound();

  const { ticket } = detail;

  return (
    <div className="mx-auto max-w-2xl space-y-6 bg-white p-6 text-slate-900 print:p-0">
      <div className="flex items-center justify-between border-b pb-4 print:hidden">
        <p className="text-sm text-muted-foreground">Pratinjau Cetak Tanda Terima Servis</p>
        <PrintTriggerButton label="Cetak Tanda Terima" />
      </div>

      <div className="flex items-start justify-between border-b pb-4">
        <div className="space-y-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo-wordmark.png"
            alt="Via Computama"
            width={170}
            height={25}
            className="h-6 w-auto object-contain"
          />
          <h1 className="text-lg font-bold">TANDA TERIMA SERVIS — VIA COMPUTAMA</h1>
          <p className="text-xs text-slate-600">
            Dokumen serah terima perangkat (tanpa data keuangan pribadi)
          </p>
        </div>
        <div className="text-right text-xs">
          <p className="font-mono font-bold text-sm">{ticket.ticket_number}</p>
          <p>{formatOrderDateTime(ticket.created_at)}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-xs font-semibold uppercase text-slate-500">Pelanggan</p>
          <p className="font-medium">{ticket.contact_name ?? "-"}</p>
          <p className="text-xs">{ticket.contact_phone ?? "-"}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase text-slate-500">Perangkat</p>
          <p className="font-medium">
            {ticket.device_type} — {ticket.brand} {ticket.model ?? ""}
          </p>
          <p className="font-mono text-xs">Serial: {ticket.serial_number ?? "-"}</p>
        </div>
      </div>

      <div className="rounded-lg border border-slate-300 p-4 text-sm">
        <p className="text-xs font-semibold uppercase text-slate-500">
          Keluhan & Kondisi Dilaporkan
        </p>
        <p className="mt-1 whitespace-pre-wrap">{ticket.issue_description}</p>
      </div>

      <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs">
        <div>
          <div className="h-16 border-b border-slate-400" />
          <p className="mt-2 font-medium">Penyerah / Pelanggan</p>
        </div>
        <div>
          <div className="h-16 border-b border-slate-400" />
          <p className="mt-2 font-medium">Penerima / Teknisi Via Computama</p>
        </div>
      </div>
    </div>
  );
}
