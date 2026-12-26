# Definisi Metrik Laporan V-com (`docs/REPORTS.md`)

Seluruh laporan di `/admin/laporan` menggunakan RPC agregat read-only (`SECURITY DEFINER`, `is_admin()`, zona waktu **`Asia/Jakarta`**, rentang maksimal **366 hari**).

## 1. Ringkasan (`admin_report_overview`)
- **Pendapatan (`revenue`)**: jumlah `COALESCE(paid_amount, total)` dari tabel `public.orders` dalam rentang `created_at` yang memiliki `payment_status = 'paid'` dan `status <> 'cancelled'`. Pesanan dibatalkan atau `refunded` **tidak dihitung**.
- **Jumlah Pesanan Lunas (`paid_orders`)**: jumlah pesanan yang memenuhi syarat pendapatan di atas.
- **Nilai Rata-rata Pesanan (`avg_order_value`)**: `AVG(COALESCE(paid_amount, total))` dibulatkan 2 desimal.
- **RFQ Masuk (`rfq_submitted`)**: total RFQ yang dibuat pada periode.
- **RFQ Disetujui (`rfq_accepted`)**: jumlah RFQ pada periode dengan status akhir `'accepted'`.
- **Konversi RFQ (`rfq_conversion_pct`)**: `(rfq_accepted / rfq_submitted) * 100` (1 desimal; `0` bila tidak ada RFQ).
- **Nilai Penawaran (`rfq_quoted_value`)**: jumlah `quoted_total` untuk RFQ yang sudah diberi penawaran pada periode.
- **Tiket Servis (`service_tickets`) & Klaim Garansi (`warranty_claims`)**: jumlah tiket servis yang dibuat pada periode (`ticket_type = 'warranty_claim'` untuk klaim garansi).
- **Rata-rata Waktu Penyelesaian Servis (`avg_service_hours`)**: rata-rata selisih jam antara `service_tickets.created_at` dan waktu pertama kali `ticket_events.status = 'done'`.

## 2. Deret Waktu (`admin_report_timeseries`)
- Metrik didukung: `revenue`, `orders`, `rfq`, `tickets`.
- Bucket waktu: `day`, `week`, `month` (dikelompokkan berdasarkan `Asia/Jakarta`).

## 3. Top Produk (`admin_report_top_products`)
- Mengurutkan produk berdasarkan pendapatan (`SUM(price_snapshot * qty)`) dan jumlah unit terjual (`SUM(qty)`) dari pesanan `payment_status = 'paid'` dan `status <> 'cancelled'`.

## 4. Performa Servis (`admin_report_service`)
- Distribusi tiket per `status` dan per `category`, serta **rata-rata** (`avg_resolution_hours`) dan **median** (`median_resolution_hours`, `PERCENTILE_CONT(0.5)`) waktu penyelesaian hingga status `'done'`.
