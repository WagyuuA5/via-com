import { notFound, redirect } from "next/navigation";
import { Star } from "lucide-react";
import { TicketDetailView } from "@/features/service/components/ticket-detail-view";
import { getUserServiceTicketDetail } from "@/features/service/queries";
import { Link } from "@/lib/i18n/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AkunServisDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { id } = await params;

  if (!user) {
    redirect(`/login?next=/akun/servis/${id}`);
  }

  const ticket = await getUserServiceTicketDetail(id);
  if (!ticket) {
    notFound();
  }

  const isCompleted = ticket.status === "done" || ticket.status === "closed";

  return (
    <div className="vcom-container py-8 sm:py-10 space-y-6">
      <TicketDetailView ticket={ticket} />
      {isCompleted ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E2E8F0] bg-[#F5F8FD] p-5">
          <div>
            <p className="text-sm font-bold text-[#0B1220]">
              Servis telah selesai — puas dengan layanan kami?
            </p>
            <p className="text-xs text-[#56657A]">
              Ulasan Anda dari tiket servis ini akan mendapat lencana Terverifikasi.
            </p>
          </div>
          <Link
            href={`/ulasan?service=servis&ticket=${ticket.id}#tulis-ulasan`}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full vcom-cta-gradient px-5 text-sm font-semibold text-[#061B45] shadow-[0_6px_16px_rgba(10,61,145,0.22)]"
          >
            <Star className="h-4 w-4" aria-hidden="true" />
            <span>Tulis Ulasan</span>
          </Link>
        </div>
      ) : null}
    </div>
  );
}
