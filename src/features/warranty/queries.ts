import { createClient } from "@/lib/supabase/server";
import { evaluateWarrantyIsActive } from "./schemas";
import type { UserWarrantyRow } from "./types";

export async function getUserWarranties(): Promise<UserWarrantyRow[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("warranties")
    .select(
      "id, serial_number, product_id, order_id, start_date, end_date, status, products(name, brand)"
    )
    .order("end_date", { ascending: false });

  if (error || !data) return [];

  type RawWarranty = {
    id: string;
    serial_number: string;
    product_id: string | null;
    order_id: string | null;
    start_date: string;
    end_date: string;
    status: string;
    products: { name: string; brand: string } | null;
  };

  return (data as unknown as RawWarranty[]).map((row) => ({
    id: row.id,
    serialNumber: row.serial_number,
    productId: row.product_id,
    productName: row.products?.name ?? null,
    productBrand: row.products?.brand ?? null,
    orderId: row.order_id,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    isActiveNow: evaluateWarrantyIsActive(row.status, row.end_date),
  }));
}
