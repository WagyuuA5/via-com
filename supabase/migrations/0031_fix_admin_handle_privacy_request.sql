-- =============================================================================
-- Migration 0031: Fix admin_handle_privacy_request (ditemukan oleh plpgsql_check)
-- Menghapus referensi kolom updated_at yang tidak ada di public.privacy_requests.
-- Signature tetap identik: (p_id uuid, p_status text, p_note text DEFAULT NULL).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_handle_privacy_request(
  p_id uuid,
  p_status text,
  p_note text DEFAULT NULL
)
RETURNS public.privacy_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_before public.privacy_requests;
  v_after public.privacy_requests;
  v_allowed boolean := false;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: hanya admin terverifikasi' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_before FROM public.privacy_requests WHERE id = p_id FOR UPDATE;
  IF v_before.id IS NULL THEN
    RAISE EXCEPTION 'Permintaan privasi tidak ditemukan.' USING ERRCODE = 'P0002';
  END IF;

  IF v_before.status = 'open' AND p_status IN ('in_review', 'rejected') THEN
    v_allowed := true;
  ELSIF v_before.status = 'in_review' AND p_status IN ('done', 'rejected') THEN
    v_allowed := true;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Transisi status permintaan privasi tidak sah: % -> %', v_before.status, p_status
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.privacy_requests
  SET status = p_status,
      note = COALESCE(NULLIF(trim(p_note), ''), note),
      handled_by = (SELECT auth.uid()),
      handled_at = CASE WHEN p_status IN ('done', 'rejected') THEN now() ELSE handled_at END
  WHERE id = p_id
  RETURNING * INTO v_after;

  PERFORM public.log_admin_action(
    'privacy.status',
    'privacy_request',
    v_after.id::text,
    format('Permintaan privasi (%s): %s -> %s', v_after.type, v_before.status, p_status),
    jsonb_build_object('status', v_before.status),
    jsonb_build_object('status', v_after.status)
  );

  RETURN v_after;
END;
$$;
