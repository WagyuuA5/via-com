# Panduan Audit Manual V-com.id (`docs/MANUAL_AUDIT.md`)

Panduan berurutan bagi pemilik proyek untuk mengaudit seluruh fitur publik, pelanggan, dan panel admin secara manual sebelum peluncuran. Seluruh daftar rute diturunkan dari [docs/ROUTE_INVENTORY.md](ROUTE_INVENTORY.md) dan prosedur operasional dari [docs/ADMIN_GUIDE.md](ADMIN_GUIDE.md).

Catat setiap temuan menggunakan templat pada [docs/AUDIT_FINDINGS_TEMPLATE.md](AUDIT_FINDINGS_TEMPLATE.md).

---

## 1. Persiapan Lingkungan

- [ ] Jalankan `npm run doctor` — pastikan Node.js `OK`, `.env.local` lengkap, ruang disk proyek & `TEMP` mencukupi (>= 5 GB), dan tidak ada proses sisa pada port `3005`/`3006`/`3100`.
- [ ] Jalankan server dev:
  - Mode jalur (admin di `/admin`): `npm run dev`
  - Mode dua host (admin di `admin.localhost:3000`): `npm run dev:two-host`
- [ ] Pastikan `GET http://localhost:3000/api/health` mengembalikan `{"status":"ok","db":"ok",...}`.
- [ ] Siapkan jendela peramban terpisah (atau profil Incognito berbeda) agar sesi **anon**, **pelanggan**, dan **admin** tidak saling bercampur.

---

## 2. Persiapan Akun Uji (Proyek `v-com-id` / `xxygmrowmxiutzynbojl`)

- [ ] **Anonim (Anon)**: sesi bersih tanpa login.
- [ ] **Pelanggan (`user`)**: akun pelanggan uji terdaftar & terverifikasi email.
- [ ] **Admin (`admin`)**: akun dengan `profiles.role = 'admin'` dan TOTP MFA aktif (`aal2`) bila `admin_mfa_required = true`.
- [ ] Pastikan akun uji **tidak** memakai data produksi dan dicatat untuk dibersihkan sebelum go-live.

---

## 3. Matriks Perangkat & Bahasa

Uji alur utama pada kombinasi berikut (pastikan 0 horizontal overflow, teks terbaca, tombol mudah diklik):

| Dimensi | Nilai Uji | Checklist |
|---|---|---|
| Perangkat — HP | `390 x 844` (Chrome / Safari mobile emulation) | [ ] Beranda, Katalog, Keranjang, Pengantaran, Akun, Admin |
| Perangkat — Tablet | `768 x 1024` | [ ] Beranda, Katalog, Penawaran, Pengantaran, Admin |
| Perangkat — Desktop | `1440 x 900` | [ ] Seluruh rute publik, pelanggan, dan admin |
| Bahasa — Indonesia | Default (`/`, `/sewa`, `/beli`, ...) | [ ] Label, mata uang Rp, validasi form, meta `lang="id"` |
| Bahasa — Inggris | Prefiks `/en` (`/en`, `/en/sewa`, `/en/beli`, ...) | [ ] Sakelar bahasa mempertahankan halaman, `lang="en"`, `hreflang` |

---

## 4. Audit Peran 1: Pengunjung Anonim (`anon`)

### 4.1 Halaman Publik (ID & EN)
- [ ] Beranda (`/` & `/en`): hero, layanan, CTA, footer, tanpa tautan `/admin` di mana pun.
- [ ] Katalog Sewa (`/sewa`, `/en/sewa`) & Detail (`/sewa/[slug]`): filter kategori/brand/harga, urutan, paginasi, parameter URL tidak valid tetap 200.
- [ ] Katalog Beli (`/beli`, `/en/beli`) & Detail (`/beli/[slug]`): spesifikasi, status stok, tombol tambah keranjang, slug tidak ada -> 404.
- [ ] Penawaran Sewa / RFQ (`/penawaran`, `/en/penawaran`): tambah unit ke draf, pindah ke `/login` lalu kembali -> draf tetap utuh.
- [ ] Keranjang (`/keranjang`, `/en/keranjang`): ubah jumlah, hapus item, sinkron antar tab, klik checkout -> diarahkan ke `/login` dengan keranjang utuh.
- [ ] Pengantaran Mandiri (`/pengantaran`, `/en/pengantaran`): pemeriksa zona/jangkauan, peta Leaflet tampil tanpa error CSP, alternatif teks aksesibel.
- [ ] Layanan Servis (`/servis`, `/en/servis`): informasi layanan, tombol buat tiket mengarah ke `/servis/baru` -> redirect `/login`.
- [ ] Cek Garansi (`/garansi`, `/en/garansi`): uji serial tidak ditemukan, serial aktif, serial kedaluwarsa (respons seragam).
- [ ] Blog (`/blog`, `/en/blog`, `/blog/[slug]`): daftar artikel tayang, artikel draft tidak muncul, detail artikel terformat rapi.
- [ ] Kontak (`/kontak`, `/en/kontak`): validasi field wajib, kirim pesan (dengan Turnstile bila aktif).
- [ ] Tentang & Legal (`/tentang`, `/kebijakan-privasi`, `/kebijakan-retur-garansi`, `/syarat-ketentuan`, `/syarat-sewa` + versi `/en/...`).

### 4.2 Proteksi Rute Terlarang bagi Anon
- [ ] Akses `/akun`, `/akun/pesanan`, `/checkout`, `/servis/baru` -> redirect ke `/login?next=...`.
- [ ] Mode jalur: akses `/admin` -> redirect `/login`; akses `/en/admin` -> redirect `/admin` -> `/login`.
- [ ] Mode dua host (`npm run dev:two-host`):
  - [ ] `http://localhost:3000/admin`, `/en/admin`, `/admin-auth/login` -> **404**.
  - [ ] `http://admin.localhost:3000/` -> redirect `/login` (merek **V-com Admin**, tanpa tautan Daftar).
  - [ ] `http://admin.localhost:3000/sewa` dan `/blog/x` -> **404**.
  - [ ] `http://admin.localhost:3000/robots.txt` -> `Disallow: /`.

---

## 5. Audit Peran 2: Pelanggan Terautentikasi (`user`)

- [ ] Autentikasi (`/register`, `/login`, `/lupa-password`, `/reset-password`): login berhasil, redirect ke `/akun`, tombol keluar berfungsi.
- [ ] Ringkasan Akun (`/akun`): metrik pesanan, RFQ, servis, dan profil tampil akurat.
- [ ] Profil & Kata Sandi (`/akun/profil`): perbarui nama/telepon/perusahaan, simpan berhasil.
- [ ] Buku Alamat (`/akun/alamat`): tambah, ubah, jadikan utama, hapus alamat.
- [ ] RFQ Pelanggan (`/penawaran` -> `/akun/penawaran`, `/akun/penawaran/[id]`, `/akun/penawaran/[id]/penawaran`): kirim RFQ, lihat penawaran dari admin, setujui/tolak, cetak penawaran.
- [ ] Checkout & Pesanan (`/checkout` -> `/akun/pesanan`, `/akun/pesanan/[id]`, `/akun/pesanan/[id]/bayar`, `/akun/pesanan/[id]/invoice`): buat pesanan, lihat instruksi transfer, unggah bukti bayar, lihat invoice, batalkan pesanan (stok kembali).
- [ ] Tiket Servis (`/servis/baru` -> `/akun/servis`, `/akun/servis/[id]`): buat tiket baru dengan lampiran foto, lihat balasan publik admin (catatan internal admin TIDAK terlihat), setujui/tolak estimasi.
- [ ] Garansi Saya (`/akun/garansi`): daftar nomor seri perangkat milik pelanggan.
- [ ] Privasi UU PDP (`/akun/privasi`): ajukan permintaan ekspor data (`export`) atau penghapusan (`delete`).
- [ ] Proteksi Admin: akun `user` membuka `/admin` (mode jalur) atau `http://admin.localhost:3000/login` (mode host) -> **ditolak** dan tidak dapat mengakses data admin.

---

## 6. Audit Peran 3: Admin (`admin`, dari `docs/ADMIN_GUIDE.md`)

> Gunakan `http://admin.localhost:3000/...` pada mode dua host (`npm run dev:two-host`) atau `http://localhost:3000/admin/...` pada mode jalur.

- [ ] **Login & MFA (`/login`, `/keamanan`)**: login admin berhasil, merek **V-com Admin**, verifikasi TOTP 6 digit (`aal2`) berjalan bila `admin_mfa_required = true`.
- [ ] **Dasbor (`/`)**: kartu antrean prioritas (RFQ baru, pembayaran, servis, pesan, privasi, stok menipis) akurat dan tautan bekerja.
- [ ] **Kategori (`/kategori`)**: tambah/edit kategori ID & EN, slug, urutan.
- [ ] **Produk & Stok (`/produk`, `/produk/baru`, `/produk/[id]`, `/produk/[id]/stok`)**: buat/edit produk, unggah foto ke `product-images`, lakukan penyesuaian stok dengan alasan -> tercatat di buku besar stok & log audit.
- [ ] **Penawaran Sewa / RFQ (`/rfq`, `/rfq/[id]`, `/rfq/[id]/penawaran`)**: filter `submitted`, kirim penawaran (`quoted`), cetak penawaran, ekspor CSV.
- [ ] **Pesanan & Pembayaran (`/pesanan`, `/pesanan/[id]`, `/pesanan/[id]/surat-jalan`)**: buka bukti pembayaran (signed URL), verifikasi/tolak, perbarui resi (`processing` -> `shipped` -> `delivered`), cetak surat jalan, uji pembatalan & refund.
- [ ] **Pengantaran & Zona (`/pengantaran`, `/pengantaran/cetak`)**: kelola zona/tarif, konfirmasi jadwal pengantaran, cetak jadwal kurir.
- [ ] **Tiket Servis (`/servis`, `/servis/[id]`, `/servis/[id]/tanda-terima`)**: ubah status servis, kirim estimasi, tulis **Balasan Publik** vs **Catatan Internal**, cetak tanda terima.
- [ ] **Garansi (`/garansi`)**: daftarkan nomor seri baru, perpanjang atau ubah status (`active`/`expired`/`void`).
- [ ] **Pesan Kontak (`/pesan`)**: ubah status pesan (`new` -> `read` -> `replied` -> `archived`).
- [ ] **Privasi UU PDP (`/privasi`)**: proses ekspor JSON & alur anonimisasi (`in_review` -> anonimisasi publik -> finalisasi auth -> `done`).
- [ ] **Blog CMS (`/blog`, `/blog/baru`, `/blog/[id]`)**: buat artikel `draft`, unggah sampul, ubah ke `published`, pastikan Markdown disanitasi.
- [ ] **Pengguna (`/pengguna`, `/pengguna/[id]`)**: lihat profil pelanggan; pastikan admin tidak bisa menurunkan peran diri sendiri.
- [ ] **Laporan (`/laporan`)**: ringkasan omzet, RFQ, servis, unduh CSV.
- [ ] **Antrean Email (`/email`)**: pantau status antrean dan tombol coba ulang.
- [ ] **Berkas Yatim (`/sistem/berkas`)**: pindai berkas yatim Storage.
- [ ] **Kesiapan Peluncuran (`/peluncuran`)**: tinjau status data perusahaan, rekening bank, admin, dan konten demo.
- [ ] **Pengaturan (`/pengaturan`)**: simpan identitas perusahaan, WhatsApp, rekening bank, jam operasional, email notifikasi.
- [ ] **Log Audit (`/log-audit`)**: pastikan aksi sensitif yang baru dijalankan tercatat (baca-saja / *append-only*).
