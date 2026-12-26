import { requireAdmin } from "@/features/admin/guard";
import { OrphanFilesClient } from "@/features/admin/components/orphan-files-client";

export const dynamic = "force-dynamic";

export default async function AdminOrphanFilesPage() {
  await requireAdmin();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Audit Berkas Yatim (Storage)
        </h1>
        <p className="text-sm text-muted-foreground">
          Pindai berkas unggahan yang tidak lagi direferensikan oleh tabel mana
          pun (termasuk gambar inline Markdown blog). Penghapusan hanya
          dilakukan secara manual dengan konfirmasi admin.
        </p>
      </div>

      <OrphanFilesClient />
    </div>
  );
}
