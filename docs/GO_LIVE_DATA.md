# Panduan Transisi ke Data Nyata & Go-Live (`docs/GO_LIVE_DATA.md`)

Ikuti urutan aman berikut saat beralih dari data demo ke data toko V-com yang sebenarnya agar situs publik tidak pernah kosong mendadak atau menampilkan tarif palsu.

---

## Urutan Langkah Aman untuk Pemilik

1. **Tambahkan Produk Asli Terlebih Dahulu (`/admin/produk`):**
   - Ikuti standar mutu pada [docs/DATA_ENTRY_GUIDE.md](DATA_ENTRY_GUIDE.md) (penamaan, spesifikasi, 3–6 foto 4:3 minimal 1200 px, harga jual/sewa, stok nyata, deskripsi ID & EN).
   - Pastikan minimal beberapa produk asli sudah berstatus **Aktif** sebelum membersihkan data demo.
2. **Konfirmasi Tarif Pengantaran Nyata (`/admin/pengantaran`):**
   - Seluruh zona seed awalnya berstatus **Biaya belum dikonfirmasi** (`fee_confirmed = false`) sehingga checkout tidak akan menggunakan ongkir perkiraan.
   - Periksa ongkir per kecamatan, centang **Biaya sudah benar**, atau gunakan tombol **Konfirmasi Massal per Kota** setelah tarif seluruh kecamatan di kota tersebut benar.
3. **Lengkapi Pengaturan Toko (`/admin/pengaturan` & `/admin/konten`):**
   - Verifikasi `company_profile` (nama badan usaha bila PT/CV, jam operasional terkonfirmasi, pin koordinat kantor bila ingin menampilkan peta Leaflet di `/kontak`).
   - Lengkapi `commerce_settings` (rekening bank resmi, kebijakan PPN, data penjual invoice) dan `warranty_config.default_months`.
   - Sesuaikan Hero, Banner Pengumuman, FAQ, Logo Klien (resmi berizin), dan Testimoni (`consent_confirmed = true`) di `/admin/konten`.
4. **Jalankan Pembersihan Data Demo — Dry-Run Dulu (`/admin/peluncuran`):**
   - Klik **Simulasi (Dry-Run)** pada bagian *Pembersihan Data Demo* (`admin_purge_demo_data(p_dry_run => true)`).
   - Periksa jumlah baris `products`, `rental_items`, `stock_movements`, `posts`, `warranties` (`is_demo = true`), serta data uji berawalan `E2E-`.
   - Setelah yakin tidak ada data asli yang ikut terhapus, ketik frasa konfirmasi **`HAPUS DATA DEMO`** (memerlukan sesi admin MFA `aal2`).
5. **Hapus Akun Uji & Aktifkan MFA Wajib (`/admin/keamanan`):**
   - Hapus akun uji E2E dari Supabase Auth Dashboard.
   - Pastikan admin produksi sudah mengaktifkan TOTP (`aal2`), lalu aktifkan `admin_mfa_required = true`.
6. **Verifikasi Akhir (`/admin/peluncuran` & `LAUNCH_STRICT=1 npm run check:prelaunch`):**
   - Pastikan **0 pemblokir** sebelum membuka situs ke pelanggan.
