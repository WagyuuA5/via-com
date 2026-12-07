import { revalidatePath } from "next/cache";
import { adminPath } from "@/lib/surface";

/**
 * Merevalidasi rute internal panel admin (/admin/...) walaupun URL eksternal
 * pada mode host adalah "/...". Next.js selalu memetakan cache ke path internal.
 */
export function revalidateAdminPath(
  subPath = "/",
  type?: "page" | "layout"
): void {
  const internalPath = adminPath(subPath, "path");
  if (type) {
    revalidatePath(internalPath, type);
  } else {
    revalidatePath(internalPath);
  }
}
