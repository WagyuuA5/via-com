# V-com.id (Ringkasan Bahasa Indonesia)

Platform web resmi **V-com.id** untuk penyewaan perangkat IT korporat (RFQ B2B), penjualan perangkat keras, penjadwalan pengantaran mandiri, tiket servis perbaikan, cek garansi berdasarkan nomor seri, serta panel admin operasional terlindungi MFA.

Etalase publik mendukung dwibahasa (**Bahasa Indonesia** default `/` dan **English** `/en`), sedangkan panel admin (`/admin`) berbahasa Indonesia.

## Ringkasan Fitur

- **Etalase Pelanggan**: Katalog sewa (`/sewa`) & beli (`/beli`), pengajuan RFQ korporat (`/penawaran`), keranjang & checkout transfer bank (`/keranjang`, `/checkout`), jadwal pengantaran berbasis zona (`/pengantaran`), tiket servis (`/servis`), cek garansi publik (`/garansi`), dasbor akun & privasi UU PDP (`/akun`), serta blog (`/blog`).
- **Panel Admin (`/admin`)**: Dasbor ringkasan, manajemen kategori/produk/stok, verifikasi RFQ & pesanan, cetak penawaran/surat jalan/tanda terima/jadwal, pengelolaan servis/garansi/pesan/privasi/blog/pengguna, laporan CSV, antrean email outbox, pembersihan berkas yatim, daftar periksa pra-peluncuran, log audit, dan keamanan MFA.

## Memulai Cepat

```bash
npm ci
cp .env.example .env.local
# Lengkapi variabel lingkungan di .env.local
npm run dev
```

## Dokumentasi Lengkap

- Dokumentasi utama (English): [README.md](README.md)
- Panduan operasional admin (Bahasa Indonesia): [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md)
- Arsitektur sistem: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Operasional email, cadangan, & pemantauan: [docs/OPERATIONS.md](docs/OPERATIONS.md)
- Panduan peluncuran produksi (Go-Live): [docs/LAUNCH.md](docs/LAUNCH.md)
- Panduan deploy dua situs Netlify & urutan merge: [docs/NETLIFY_DEPLOY.md](docs/NETLIFY_DEPLOY.md)
- Daftar periksa pra-peluncuran: [docs/PRELAUNCH_CHECKLIST.md](docs/PRELAUNCH_CHECKLIST.md)
- Kebijakan keamanan: [SECURITY.md](SECURITY.md)
