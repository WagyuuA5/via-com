-- =============================================================================
-- Migration 0022b: Hardening Function EXECUTE Privileges (1.5)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
-- Aturan:
-- 1. Trigger functions tidak boleh dieksekusi langsung oleh PUBLIC / anon / authenticated.
-- 2. Fungsi pembangkit nomor internal tidak boleh dieksekusi oleh PUBLIC / anon.
--    (generate_rfq_number tetap boleh oleh authenticated karena dipakai sebagai
--     DEFAULT kolom rfq.rfq_number pada INSERT oleh pelanggan terautentikasi.)
-- 3. Fungsi internal (expire_stale_orders, expire_stale_quotes, log_admin_action,
--    cleanup_old_warranty_lookups) tidak dapat dieksekusi klien.

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_order_number() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_ticket_number() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_rfq_number() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_rfq_number() TO authenticated;
