# Mode Gratis & Daftar Layanan Eksternal (`docs/FREE_STACK.md`)

Dokumen ini merinci seluruh layanan eksternal yang digunakan V-com.id pada mode **100% gratis tanpa kartu kredit**, lengkap dengan batasan, risiko, mitigasi, dan titik kapan sebaiknya beralih ke paket berbayar.

> **Penting:** Batasan dan syarat layanan pihak ketiga dapat berubah sewaktu-waktu. Selalu **periksa dokumentasi resmi terbaru** sebelum go-live *(diperiksa pada 2026-12-15)*.

---

## 1. Matriks Layanan Eksternal

| Layanan | Fungsi di V-com.id | Batasan Paket Gratis *(periksa dokumentasi resmi terbaru, diperiksa pada 2026-12-15)* | Risiko | Mitigasi | Kapan Beralih Berbayar |
| --- | --- | --- | --- | --- | --- |
| **Supabase (Free)** | PostgreSQL, Auth, RLS, Storage, Edge Functions | Batas kapasitas DB, Storage, egress, dan jumlah permintaan Edge Function sesuai tier Free; proyek dapat dijeda (*pause*) saat inaktif; **tidak menjamin cadangan harian otomatis** *(periksa dokumentasi resmi terbaru, 2026-12-15)*. | Situs berhenti saat proyek dijeda; kehilangan data bila tidak ada backup mandiri. | Pemantau uptime gratis ke `/api/health` + workflow backup mingguan GitHub Actions (`backup.yml`) + ekspor manual Storage. | Saat trafik produksi aktif setiap hari atau butuh PITR / daily backup terkelola (Supabase Pro). |
| **Vercel (Hobby)** | Hosting Next.js App Router + `*.vercel.app` gratis | **Syarat penggunaan Hobby khusus penggunaan pribadi non-komersial**; batas bandwidth & eksekusi serverless *(periksa dokumentasi resmi terbaru, 2026-12-15)*. | **Toko komersial di Vercel Hobby berisiko penangguhan akun/proyek** oleh Vercel. | Gunakan paket berbayar (Vercel Pro) saat mulai bertransaksi komersial, **atau** evaluasi host lain yang syarat tier gratisnya mengizinkan penggunaan komersial (verifikasi syarat terbaru sendiri sebelum deploy). | **Segera sebelum menerima transaksi komersial nyata** (atau pindah ke host yang mengizinkan komersial). |
| **GitHub Actions** | CI kualitas/keamanan (`ci.yml`) & backup mingguan (`backup.yml`) | Kuota menit bulanan gratis untuk repo privat (dan lebih longgar untuk publik) *(periksa dokumentasi resmi terbaru, 2026-12-15)*. | Kuota menit habis bila workflow terlalu sering berjalan. | Jalankan CI hanya pada push/PR relevan; jadwal backup mingguan ringan. | Bila tim dan frekuensi PR melebihi kuota menit bulanan. |
| **Cloudflare Turnstile** | Anti-bot form publik (`/garansi`, `/kontak`, Auth) | Tier gratis tersedia tanpa kartu kredit dengan batas penggunaan wajar *(periksa dokumentasi resmi terbaru, 2026-12-15)*. | Pemblokiran sementara bila salah konfigurasi hostname. | Daftarkan seluruh hostname (`*.vercel.app` atau domain kustom) di dashboard Turnstile. | Saat butuh analitik/SLA enterprise. |
| **OpenStreetMap (Tile Publik)** | Peta Leaflet (`/pengantaran`, `/kontak` bila koordinat diisi, pemilih koordinat admin) | Gratis sesuai *Tile Usage Policy* OSM (pemakaian wajar, wajib atribusi, dilarang scraping/trafik berat) *(periksa dokumentasi resmi terbaru, 2026-12-15)*. | Throttling / blokir tile bila trafik peta tinggi. | Muat malas Leaflet (hanya saat scroll berhenti / klik / fokus) + alternatif teks zona lengkap + tautan Google Maps/OSM. | Saat trafik harian halaman peta tinggi (pindah ke penyedia tile komersial / self-host). |
| **Tautan Google Maps (`maps/search`)** | Tombol "Petunjuk arah" di `/kontak` | URL pencarian publik `https://www.google.com/maps/search/?api=1&query=...` gratis tanpa API key *(periksa dokumentasi resmi terbaru, 2026-12-15)*. | Bergantung format URL Google Maps. | Disediakan tautan pendamping OpenStreetMap & alamat lengkap teks polos. | Tidak perlu berbayar kecuali ingin embed Google Maps JS API. |
| **Gmail + Google Apps Script Relay** | Pengiriman email transaksional tanpa domain sendiri (`EMAIL_PROVIDER=gmail_script`) | Kuota kirim harian akun Gmail / Apps Script terbatas (bawaan aplikasi dibatasi 90/hari melalui `app_settings.email_daily_cap`) *(periksa dokumentasi resmi terbaru, 2026-12-15)*. | Kuota harian habis pada hari sibuk; email dari `@gmail.com` lebih rentan masuk folder spam pada penerima korporat. | Sistem prioritas antrean (`priority 1..3`), auto-requeue ke 08:00 WIB besok saat `quota_exceeded`, teks polos + `replyTo`. | Saat volume email > ~50–80/hari atau sudah memiliki domain `.id` (pindah ke Resend/SMTP domain sendiri). |
| **WhatsApp Click-to-Chat (`wa.me`)** | Tombol konsultasi Admin 1 & Admin 2 | Gratis selamanya, tanpa API, tanpa skrip pihak ketiga, tanpa biaya per pesan *(periksa dokumentasi resmi terbaru, 2026-12-15)*. | Tidak mengirim pesan otomatis dari server; pengguna harus menekan kirim di aplikasi WA. | Pesan awal kontekstual sudah terisi otomatis; fallback `/kontak` saat tanpa JS. | Pasca-launch bila butuh bot/notifikasi otomatis via WhatsApp Business API (berbayar per percakapan + verifikasi Meta). |
| **PageSpeed Insights** | Audit Core Web Vitals & Lighthouse jarak jauh | Gratis via web/API untuk audit berkala *(periksa dokumentasi resmi terbaru, 2026-12-15)*. | Tidak berjalan otomatis di CI lokal tanpa URL publik. | Gunakan `npm run test:perf` lokal (Playwright 4× CPU) + PageSpeed Insights pasca-deploy. | Tidak perlu berbayar. |
| **Pemantau Uptime Gratis** | Ping berkala `GET /api/health` (mis. UptimeRobot / cron eksternal gratis) | Interval ping gratis (umumnya 5 menit) dan batas jumlah monitor *(periksa dokumentasi resmi terbaru, 2026-12-15)*. | False alarm bila jaringan monitor terganggu. | Endpoint `/api/health` mengembalikan `200` + `no-store` dengan timeout DB 3 detik dan sekaligus menjaga Supabase Free tetap aktif. | Bila butuh interval < 1 menit atau notifikasi SMS/on-call. |

---

## 2. Mode Tanpa Domain Berbayar

Domain `.id` bersifat berbayar tahunan. Sebelum membeli domain sendiri, tersedia **dua opsi gratis** pada alamat bawaan `*.vercel.app`:

### Opsi A (Direkomendasikan): Dua Alias `*.vercel.app` pada Satu Proyek
1. Di Vercel Dashboard proyek V-com → **Settings → Domains**, tambahkan dua alias `*.vercel.app` pada proyek yang sama (mis. `vcom-store.vercel.app` dan `vcom-admin-panel.vercel.app`) — **verifikasi langsung di dashboard bahwa Vercel mengizinkan penambahan alias kedua pada akun Anda**.
2. Set environment variables server-side di Vercel:
   - `PUBLIC_HOST=vcom-store.vercel.app`
   - `ADMIN_HOST=vcom-admin-panel.vercel.app`
   - `NEXT_PUBLIC_SITE_URL=https://vcom-store.vercel.app`
3. Daftarkan `https://vcom-admin-panel.vercel.app/**` pada Supabase Auth → Redirect URLs.

### Opsi B: Mode Jalur (`/admin` pada Host yang Sama) dengan Penanda Eksplisit
Bila dua alias host belum tersedia:
1. Biarkan `ADMIN_HOST` kosong dan set secara eksplisit:
   ```bash
   ALLOW_ADMIN_PATH_IN_PRODUCTION=1
   ```
2. Tanpa `ALLOW_ADMIN_PATH_IN_PRODUCTION=1`, aplikasi **tetap gagal start (fail-fast)** di produksi bila `ADMIN_HOST` kosong agar mode jalur tidak aktif secara tidak sengaja.
3. Dengan `ALLOW_ADMIN_PATH_IN_PRODUCTION=1`, `/admin/peluncuran` dan `npm run check:prelaunch` menampilkan **PERINGATAN** (*"Admin di jalur yang sama"*), bukan pemblokir. Panel admin tetap terlindungi autentikasi, MFA `aal2`, RLS, dan `requireAdmin()`.

---

## 3. Pagar Biaya Otomatis (`npm run check:free-stack`)

Skrip [scripts/check-free-stack.mjs](../../scripts/check-free-stack.mjs) berjalan otomatis di CI dan memverifikasi:
1. Seluruh dependensi di `package.json` berada pada daftar izin gratis (*allowlist*).
2. Seluruh variabel lingkungan layanan eksternal di `.env.example` berada pada daftar izin gratis.
3. Paket atau variabel layanan berbayar (SDK pembayaran, pelacakan galat berbayar, dsb.) otomatis **GAGAL** kecuali ditambahkan secara sadar dan tercatat ke daftar izin di `scripts/check-free-stack.mjs` beserta alasan persetujuan pemilik.
