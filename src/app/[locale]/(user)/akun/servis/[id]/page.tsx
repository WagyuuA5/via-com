import { notFound, redirect } from "next/navigation";
import { TicketDetailView } from "@/features/service/components/ticket-detail-view";
import { getUserServiceTicketDetail } from "@/features/service/queries";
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

  return (
    <div className="vcom-container py-8 sm:py-10 space-y-6">
      <TicketDetailView ticket={ticket} />
    </div>
  );
}
