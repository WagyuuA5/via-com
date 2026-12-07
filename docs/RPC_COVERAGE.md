# Matriks Cakupan Tes RPC (`docs/RPC_COVERAGE.md`)

Diverifikasi langsung terhadap `pg_proc` + `has_function_privilege` pada Supabase `v-com-id` (`xxygmrowmxiutzynbojl`) serta divalidasi otomatis oleh [scripts/check-rpc-coverage.mjs](../scripts/check-rpc-coverage.mjs) (`npm run check:rpc`).

## Ringkasan Cakupan

- **Total fungsi non-trigger di schema `public`**: `72` nama unik (`73` overload di `pg_proc`; `check_warranty_by_serial(p_serial_number text)` adalah overload lama yang sudah di-REVOKE dari `anon`/`authenticated`).
- **Fungsi client-callable (`anon` / `authenticated`)**: **60**
  - **Tertutup tes fungsional nyata**: **60 / 60 (100%)**
  - **Belum tertutup**: **0**
- **Fungsi internal (allowlist tertulis, REVOKE dari `anon` & `authenticated`)**: **12**

---

## 1. Matriks Lengkap 60 Fungsi Client-Callable

| # | Fungsi (`public.*`) | Hak Eksekusi | Berkas Tes RLS | Nama Kasus Utama |
|---|---|---|---|---|
| 1 | `add_ticket_note` | `authenticated` | `06_service_warranty.sql` | `04_cross_user_ticket_note_blocked` |
| 2 | `add_ticket_photos` | `authenticated` | `15_rpc_coverage.sql` | `10_add_ticket_photos_ok` |
| 3 | `admin_add_internal_note` | `authenticated` | `09_admin_9b.sql`, `11_admin_9c.sql` | `D11_mfa_aal1_blocked_on_9b_rpc`, `23_priv_export_no_internal_notes` |
| 4 | `admin_adjust_stock` | `authenticated` | `08_admin_9a.sql` | `G5_adjust_stock_guards_and_movement`, `P1_7_sequential_stock_adjustments_consistent` |
| 5 | `admin_anonymize_user` | `authenticated` | `11_admin_9c.sql` | `26_priv_anon_admin_blocked` .. `31_priv_audit_logged` |
| 6 | `admin_cancel_order` | `authenticated` | `09_admin_9b.sql` | `D5_admin_cancel_restock_no_double_and_refund` |
| 7 | `admin_confirm_delivery` | `authenticated` | `09_admin_9b.sql` | `D7_delivery_schedule_dynamic_days_and_holidays` |
| 8 | `admin_delete_category` | `authenticated` | `08_admin_9a.sql` | `G6_dup_slug_and_delete_guards` |
| 9 | `admin_delete_product` | `authenticated` | `08_admin_9a.sql` | `G6_dup_slug_and_delete_guards`, `P1_7_rfq_referenced_product_delete_blocked` |
| 10 | `admin_export_user_data` | `authenticated` | `11_admin_9c.sql` | `21_priv_export_open_blocked` .. `25_priv_export_no_internal_ticket_events` |
| 11 | `admin_extend_warranty` | `authenticated` | `15_rpc_coverage.sql` | `12_admin_extend_warranty_ok` |
| 12 | `admin_handle_privacy_request` | `authenticated` | `15_rpc_coverage.sql` | `01_privacy_non_admin_blocked` .. `09_privacy_rejected_to_done_blocked` |
| 13 | `admin_list_orphan_files` | `authenticated` | `13_launch_readiness.sql` | `01_orphan_non_admin_blocked` .. `05_orphan_old_unreferenced_listed` |
| 14 | `admin_list_users` | `authenticated` | `11_admin_9c.sql` | `02_anon_blocked`, `04_aal1_users_blocked` |
| 15 | `admin_mark_refunded` | `authenticated` | `09_admin_9b.sql` | `D5_admin_cancel_restock_no_double_and_refund` |
| 16 | `admin_prelaunch_status` | `authenticated` | `13_launch_readiness.sql` | `13_prelaunch_status_detects_test_and_demo` |
| 17 | `admin_propose_estimate` | `authenticated` | `11_admin_9c.sql` | `08_ticket_repair_while_proposed_blocked`, `11`..`13` |
| 18 | `admin_purge_demo_data` | `authenticated` | `13_launch_readiness.sql` | `06_purge_non_admin_blocked` .. `12_purge_real_keeps_real_product` |
| 19 | `admin_quote_rfq` | `authenticated` | `09_admin_9b.sql` | `D2_rfq_quote_server_total_revision_accept_expire`, `D3`, `D11` |
| 20 | `admin_register_order_warranties` | `authenticated` | `11_admin_9c.sql` | `14_warranty_undelivered_blocked` .. `18_warranty_dup_serial_blocked` |
| 21 | `admin_remove_post` | `authenticated` | `15_rpc_coverage.sql` | `15_admin_remove_post_ok` |
| 22 | `admin_reply_ticket` | `authenticated` | `11_admin_9c.sql` | `09_ticket_internal_hidden_customer`, `10_ticket_internal_visible_admin` |
| 23 | `admin_report_overview` | `authenticated` | `11_admin_9c.sql` | `05_aal1_report_blocked`, `40_report_367d_blocked`, `41_report_excludes_cancelled` |
| 24 | `admin_report_service` | `authenticated` | `15_rpc_coverage.sql` | `16_admin_report_service_ok` |
| 25 | `admin_report_timeseries` | `authenticated` | `15_rpc_coverage.sql` | `17_admin_report_timeseries_ok` |
| 26 | `admin_report_top_products` | `authenticated` | `15_rpc_coverage.sql` | `18_admin_report_top_products_ok` |
| 27 | `admin_retry_email` | `authenticated` | `12_email.sql` | `18_admin_retry_email_requeues_with_audit` |
| 28 | `admin_set_message_status` | `authenticated` | `11_admin_9c.sql` | `20_contact_message_spam_status` |
| 29 | `admin_set_rfq_status` | `authenticated` | `09_admin_9b.sql` | `D1`, `D2` |
| 30 | `admin_set_setting` | `authenticated` | `08_admin_9a.sql`, `09_admin_9b.sql` | `G8_set_setting_whitelist_and_types`, `P1_6a_mfa_enable_requires_aal2`, `D7` |
| 31 | `admin_set_ticket_status` | `authenticated` | `11_admin_9c.sql` | `01`, `03`, `07_ticket_matrix_all_49_pairs`, `08` |
| 32 | `admin_set_user_role` | `authenticated` | `11_admin_9c.sql` | `32_role_self_blocked` .. `39_role_audit_logged` |
| 33 | `admin_set_warranty_status` | `authenticated` | `15_rpc_coverage.sql` | `13_admin_set_warranty_status_ok` |
| 34 | `admin_set_zone_active` | `authenticated` | `15_rpc_coverage.sql` | `14_admin_set_zone_active_ok` |
| 35 | `admin_update_order_status` | `authenticated` | `09_admin_9b.sql` | `D3_transition_matrices_enforced`, `D12_e2e_order_delivered` |
| 36 | `admin_upsert_category` | `authenticated` | `08_admin_9a.sql` | `G1`, `G2`, `G3` |
| 37 | `admin_upsert_delivery_zone` | `authenticated` | `09_admin_9b.sql` | `D9_delivery_zone_validations`, `D11` |
| 38 | `admin_upsert_post` | `authenticated` | `11_admin_9c.sql` | `06_aal1_blog_blocked`, `42`..`45` |
| 39 | `admin_upsert_product` | `authenticated` | `08_admin_9a.sql` | `G4_upsert_product_atomic_rollback`, `G6` |
| 40 | `admin_verify_payment` | `authenticated` | `09_admin_9b.sql` | `D4_payment_verify_reject_reupload_approve_lock`, `D11` |
| 41 | `cancel_order` | `authenticated` | `04_orders.sql` | `03`, `07_cancel_restores_stock_and_logs_movement`, `12` |
| 42 | `cancel_rfq` | `authenticated` | `03_rfq.sql` | `03_other_user_cancel_blocked`, `09_cancel_from_accepted_blocked` |
| 43 | `cancel_service_ticket` | `authenticated` | `15_rpc_coverage.sql` | `11_cancel_service_ticket_ok` |
| 44 | `check_warranty_by_serial` | `anon`, `authenticated` | `06_service_warranty.sql`, `11_admin_9c.sql` | `07`, `08`, `13_warranty_global_300_rate_limit_works`, `19` |
| 45 | `create_order` | `authenticated` | `04`, `05`, `06`, `09`, `11`, `12` | `04_fake_price_and_name_ignored`, `05`, `06`, `08`..`11`, `20_ft_order` |
| 46 | `create_privacy_request` | `authenticated` | `07_content.sql` | `07_duplicate_open_privacy_request_blocked`, `08_privacy_4th_in_24h_blocked` |
| 47 | `create_service_ticket` | `authenticated` | `06`, `11`, `12`, `15` | `05`, `06`, `09`..`12`, `21_ft_ticket` |
| 48 | `expire_own_stale_orders` | `authenticated` | `15_rpc_coverage.sql` | `19_expire_own_stale_orders_ok` |
| 49 | `generate_rfq_number` | `authenticated` | `15_rpc_coverage.sql` | `20_generate_rfq_number_ok` |
| 50 | `get_commerce_public` | `authenticated` | `15_rpc_coverage.sql` | `21_get_commerce_public_ok` |
| 51 | `get_payment_instructions` | `authenticated` | `09_admin_9b.sql` | `D8_payment_instructions_owner_only` |
| 52 | `is_admin` | `authenticated` | `08_admin_9a.sql` | `G3_mfa_off_aal1_allowed`, `G3_mfa_on_aal1_rejected`, `G3_mfa_on_aal2_allowed` |
| 53 | `link_warranty_to_account` | `authenticated` | `06_service_warranty.sql` | `09_link_warranty_and_claim_e2e` |
| 54 | `reconcile_sale_stock` | `authenticated` | `04_orders.sql`, `09_admin_9b.sql`, `10_function_privileges.sql` | `13_stock_reconciliation_zero_diff`, `D6`, `reconcile_sale_stock_blocks_non_admin` |
| 55 | `respond_service_estimate` | `authenticated` | `11_admin_9c.sql` | `11_estimate_other_user_blocked`, `12_estimate_expired_blocked`, `13_estimate_owner_approved` |
| 56 | `respond_to_quote` | `authenticated` | `03_rfq.sql`, `09_admin_9b.sql` | `07_expired_quote_accept_blocked`, `08_e2e_submitted_quoted_accepted_with_events`, `D2` |
| 57 | `set_delivery_preference` | `authenticated` | `05_delivery.sql` | `05`..`08_cross_user_preference_blocked` |
| 58 | `set_preferred_locale` | `authenticated` | `15_rpc_coverage.sql` | `22_set_preferred_locale_ok` |
| 59 | `submit_contact_message` | `anon`, `authenticated` | `07_content.sql` | `05_contact_rate_limit_5_per_hour` |
| 60 | `submit_payment_proof` | `authenticated` | `04_orders.sql`, `09_admin_9b.sql` | `14_payment_proof_outside_owner_folder_blocked`, `D4` |

---

## 2. Allowlist Tertulis 12 Fungsi Internal (Non-Client)

Seluruh fungsi berikut di-REVOKE dari `PUBLIC`, `anon`, dan `authenticated` (terverifikasi otomatis oleh `10_function_privileges.sql`):

| Fungsi | Alasan |
|---|---|
| `claim_email_batch` | Internal worker Edge Function `send-emails` (`service_role` only); diuji di `12_email.sql` |
| `cleanup_old_warranty_lookups` | Utilitas pembersihan terjadwal internal |
| `enqueue_email` | Internal dipanggil trigger email & helper; diuji di `12_email.sql` |
| `enqueue_staff_emails` | Internal dipanggil trigger email staf; diuji di `12_email.sql` |
| `enqueue_user_email` | Internal dipanggil trigger email pelanggan; diuji di `12_email.sql` |
| `expire_stale_orders` | Utilitas kedaluwarsa pesanan terjadwal internal |
| `expire_stale_quotes` | Utilitas kedaluwarsa penawaran terjadwal internal; diuji di `09_admin_9b.sql` |
| `generate_order_number` | Helper internal dipanggil dari `create_order()` |
| `generate_ticket_number` | Helper internal dipanggil dari `create_service_ticket()` |
| `log_admin_action` | Helper internal dipanggil dari seluruh RPC `admin_*` |
| `mark_email_failed` | Internal worker Edge Function `send-emails` (`service_role` only); diuji di `12_email.sql` |
| `mark_email_sent` | Internal worker Edge Function `send-emails` (`service_role` only) |
