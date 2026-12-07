# Panduan Operasional Admin V-com.id (`docs/ADMIN_GUIDE.md`)

Panduan langkah demi langkah (SOP) bagi tim operasional V-com.id untuk mengelola seluruh modul pada panel admin `/admin`.

---

## 1. Alamat Panel Admin, Masuk & Keamanan MFA

- **Produksi (mode host):** akses melalui subdomain khusus **`https://admin.v-com.id`** (URL bersih `/`, `/produk`, `/rfq`, `/keamanan`). Jalur `/admin` di host publik `v-com.id` sengaja mengembalikan **404** dan sesi antara kedua host tidak pernah dibagi (cookie host-only).
- **Pengembangan / Preview (mode path):** bila `ADMIN_HOST` tidak diset, panel tersedia di `/admin`.

1. Buka `https://admin.v-com.id/login` (merek **V-com Admin**, Bahasa Indonesia, tanpa tautan pendaftaran) menggunakan akun berizin `admin`. Pengguna non-admin otomatis ditolak dan sesinya dibatalkan.
2. Saat `admin_mfa_required` aktif, sistem akan meminta verifikasi kode TOTP 6 digit (`aal2`).
3. Jika MFA belum terdaftar, buka `/keamanan`, pindai QR code dengan aplikasi autentikator (Google Authenticator / Authy / 1Password), lalu masukkan kode verifikasi 6 digit.
4. Jangan membagikan akun admin bersama; setiap staf wajib memakai akun pribadi agar **Log Audit** mencatat pelaku secara akurat.

---

## 2. Dasbor Ringkasan (`/admin`)

- Menampilkan antrean prioritas: RFQ baru (`submitted`), pembayaran menunggu verifikasi (`awaiting_verification`), tiket servis terbuka, pesan kontak belum dibaca, permintaan privasi terbuka, serta produk dengan stok menipis.
- Klik kartu metrik untuk langsung masuk ke daftar kerja terkait.

---

## 3. Kategori, Produk & Buku Besar Stok (`/admin/kategori`, `/admin/produk`)

1. **Kategori (`/admin/kategori`)**: Tambah/ubah nama ID & EN, slug, dan urutan tampil.
2. **Produk (`/admin/produk`, `/admin/produk/baru`, `/admin/produk/[id]`)**:
   - Lengkapi nama & deskripsi ID/EN, spesifikasi teknis, status aktif, flag `Sewa` / `Beli`, harga sewa (harian/bulanan) dan harga jual.
   - Unggah foto produk ke bucket publik `product-images` dan tentukan foto utama.
3. **Penyesuaian Stok (`/admin/produk/[id]/stok`)**:
   - Selalu gunakan formulir penyesuaian stok (bukan edit manual database) dengan alasan jelas (mis. "Restok pemasok", "Opname gudang").
   - Setiap perubahan stok otomatis tercatat pada `stock_movements` dan `admin_audit_logs`.

---

## 4. Penawaran Sewa Korporat / RFQ (`/admin/rfq`)

1. Buka `/admin/rfq` dan filter status `submitted`.
2. Klik detail RFQ (`/admin/rfq/[id]`), tinjau daftar perangkat, jumlah unit, durasi sewa, dan lokasi pengantaran.
3. Masukkan harga satuan penawaran, tanggal berlaku (`valid_until`), dan catatan penawaran, lalu klik **Kirim Penawaran** (`quoted`).
4. Klik **Cetak Penawaran** (`/admin/rfq/[id]/penawaran`) untuk mencetak atau menyimpan PDF resmi penawaran.
5. Setelah pelanggan menyetujui (`accepted`) atau menolak (`rejected`), perbarui status operasional hingga selesai. Gunakan **Ekspor CSV** untuk pelaporan tim sales.

---

## 5. Pesanan, Verifikasi Pembayaran & Surat Jalan (`/admin/pesanan`)

1. Buka `/admin/pesanan` dan pilih pesanan berstatus `awaiting_verification`.
2. Di halaman detail (`/admin/pesanan/[id]`), buka **Bukti Pembayaran** (URL bertanda tangan sementara) dan cocokkan nominal dengan mutasi rekening bank perusahaan.
3. Pilih tindakan:
   - **Verifikasi Pembayaran**: status berubah ke `paid`, stok terkonfirmasi, dan email notifikasi terkirim ke pelanggan.
   - **Tolak Bukti Pembayaran**: wajib isi alasan penolakan; pelanggan dapat mengunggah ulang bukti baru.
4. Perbarui status pengiriman (`processing` -> `shipped` dengan nama kurir & nomor resi -> `delivered`).
5. Buka **Surat Jalan** (`/admin/pesanan/[id]/surat-jalan`) untuk dicetak dan disertakan saat pengiriman.
6. Pembatalan (`cancelled`) mengembalikan stok secara atomik; jika dana sudah masuk, catat status `refunded` melalui tombol pengembalian dana.

---

## 6. Pengantaran Mandiri & Zona (`/admin/pengantaran`)

1. Kelola daftar zona cakupan (kota/kecamatan, biaya antar, status aktif/nonaktif).
2. Konfirmasi jadwal pengantaran pesanan (`delivery_confirmed`) dengan tanggal dan slot waktu.
3. Gunakan **Cetak Jadwal Pengantaran** (`/admin/pengantaran/cetak`) untuk daftar tugas kurir harian.

---

## 7. Tiket Servis & Tanda Terima (`/admin/servis`)

1. Tinjau tiket baru di `/admin/servis`, buka detail (`/admin/servis/[id]`), periksa keluhan dan foto lampiran privat.
2. Perbarui status tahapan servis (`received` -> `diagnosing` -> `waiting_approval` -> `in_repair` -> `ready` -> `completed`).
3. Kirim **Estimasi Biaya** bila perbaikan berbayar; pelanggan akan menerima notifikasi email untuk menyetujui/menolak estimasi.
4. Gunakan tab balasan:
   - **Balasan Publik** (`is_internal = false`): terlihat oleh pelanggan dan mengirim notifikasi email.
   - **Catatan Internal** (`is_internal = true`): hanya terlihat oleh admin dan **tidak** mengirim email ke pelanggan.
5. Cetak **Tanda Terima Servis** (`/admin/servis/[id]/tanda-terima`) saat unit diterima/diserahkan.

---

## 8. Garansi Perangkat (`/admin/garansi`)

1. Daftarkan nomor seri perangkat dari pesanan yang selesai atau secara manual dengan tanggal mulai dan berakhir.
2. Perpanjang masa garansi atau ubah status (`active`, `expired`, `void`) dengan alasan yang tercatat di log audit.

---

## 9. Pesan Kontak (`/admin/pesan`)

- Tinjau pesan publik dari formulir `/kontak`, ubah status (`new` -> `read` -> `replied` -> `archived`), dan balas langsung ke kontak pelanggan.

---

## 10. Permintaan Privasi UU PDP (`/admin/privasi`)

1. Tinjau permintaan bertipe `export` (ekspor data) atau `delete` (penghapusan/anonimisasi) dari pelanggan.
2. Untuk permintaan `export`: klik **Ekspor Data Pengguna (JSON)**, verifikasi kelengkapan, kirimkan ke pemilik akun secara aman, lalu ubah status ke `done`.
3. Untuk permintaan `delete`:
   - Ubah status permintaan ke `in_review`.
   - Klik **Anonimisasi Data Publik** (menghapus PII di `public.*` dan berkas pribadi sambil mempertahankan baris transaksi anonim untuk pembukuan).
   - Klik **Selesaikan Anonimisasi Akun Auth** (memanggil Edge Function `admin-user-actions` untuk mengganti email auth menjadi `deleted+<uuid>@invalid.local`, melepas MFA, dan memblokir login tanpa menghapus FK).
   - Tandai permintaan sebagai `done`.

---

## 11. Blog CMS (`/admin/blog`)

- Buat/edit artikel bilingual (pilih locale `id` atau `en`), unggah gambar sampul ke `blog-images`, simpan sebagai `draft`, lalu ubah ke `published` bila siap tayang. Konten Markdown disanitasi otomatis (`rehype-sanitize`).

---

## 12. Pengguna, Laporan, Email, Berkas & Pengaturan

- **Pengguna (`/admin/pengguna`)**: Tinjau profil pelanggan dan kelola promosi/demosi peran (tidak dapat menurunkan peran diri sendiri).
- **Laporan (`/admin/laporan`)**: Pantau ringkasan omzet, RFQ, servis, dan unduh laporan CSV.
- **Antrean Email (`/admin/email`)**: Pantau status `queued` / `sent` / `failed` / `skipped` dan klik **Coba Ulang** untuk email gagal.
- **Berkas Yatim (`/admin/sistem/berkas`)**: Pindai berkas Storage yang tidak lagi dirujuk oleh database dan hapus berkas yatim dengan aman.
- **Kesiapan Peluncuran (`/admin/peluncuran`)**: Periksa status data perusahaan, rekening bank, pengguna admin, dan konten demo sebelum go-live.
- **Pengaturan (`/admin/pengaturan`)**: Isi identitas perusahaan, nomor WhatsApp, rekening bank transfer, jam operasional, alamat kantor, serta daftar email staf notifikasi.
- **Log Audit (`/admin/log-audit`)**: Riwayat aksi sensitif admin yang bersifat baca-saja (*append-only*).
