-- =============================================================================
-- Migration 0022c: Add Missing Foreign Key Indexes (1.6)
-- Project: v-com-id (xxygmrowmxiutzynbojl)
-- =============================================================================
-- Menutup 2 temuan unindexed_foreign_keys dari Supabase performance advisor:
-- 1. public.internal_notes(created_by) -> internal_notes_created_by_fkey
-- 2. public.orders(verified_by)        -> orders_verified_by_fkey

CREATE INDEX IF NOT EXISTS idx_internal_notes_created_by
  ON public.internal_notes (created_by)
  WHERE created_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_verified_by
  ON public.orders (verified_by)
  WHERE verified_by IS NOT NULL;
