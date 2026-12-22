# Panduan Pengisian Produk Asli (`docs/DATA_ENTRY_GUIDE.md`)

Panduan standar pengisian katalog produk V-com melalui `/admin/produk` agar tampilan kartu produk, pencarian, SEO, dan versi dwibahasa (ID & EN) terlihat profesional.

---

## 1. Standar Penamaan & Slug

- **Format Nama:** `<Merek> <Seri> <Model/Generasi> — <Prosesor Ringkas>`
  - Contoh ID: `Lenovo ThinkPad T14 Gen 4 — Intel Core i5 Gen 13`
  - Contoh EN: `Lenovo ThinkPad T14 Gen 4 — Intel Core i5 13th Gen`
- **Slug URL:** huruf kecil, tanda hubung (`-`), tanpa spasi/karakter khusus (mis. `lenovo-thinkpad-t14-gen-4`). Jangan ubah slug setelah produk terindeks Google.

## 2. Kunci Spesifikasi (`specs` JSON / Formulir)

Gunakan kunci konsisten berikut agar chip spesifikasi pada kartu produk dan tabel detail tampil seragam:

| Kunci | Contoh Nilai |
| --- | --- |
| `processor` | `Intel Core i5-1335U (10 Core)` |
| `ram` | `16 GB DDR4 / DDR5` |
| `storage` | `512 GB NVMe SSD` |
| `display` | `14" FHD IPS Anti-Glare` |
| `gpu` | `Intel Iris Xe Graphics` |
| `os` | `Windows 11 Pro Original` |
| `condition` | `Baru` / `Refurbished Grade A` |

## 3. Standar Foto Produk

- **Jumlah:** **3 sampai 6 foto** per unit (tampak depan 3/4, keyboard & layar, port sisi kiri/kanan, tampilan tertutup).
- **Rasio & Resolusi:** rasio **4:3**, sisi terpanjang minimal **1200 px** (maksimal 4 MB per unggahan; sistem otomatis mengompresi ke WebP <= 2000 px, menghapus EXIF/GPS, dan membuat `blurDataURL`).
- **Latar Belakang:** bersih, terang, pencahayaan merata, tanpa watermark toko lain dan tanpa teks promosi berlebihan pada gambar.

## 4. Harga, Stok & Mode Layanan

- **Sewa (`is_for_rent = true`):** isi tarif sewa bulanan (`price_per_month`), minimal durasi (bulan), dan stok sewa (`stock_rent`).
- **Beli (`is_for_sale = true`):** isi harga jual (`sale_price`) dan stok jual (`stock_sale`) melalui buku besar stok (`/admin/produk/[id]/stok`).

## 5. Deskripsi Dwibahasa (ID & EN)

- Tulis deskripsi **ID** (ringkas: kegunaan tim, keunggulan unit, kelengkapan paket, garansi).
- Isi juga bidang **EN** (`name_en`, `description_en`) — gunakan tombol **Salin dari ID** lalu terjemahkan agar tidak muncul penanda *"EN belum diisi"*.

## 6. Daftar Periksa Mutu Sebelum Mengaktifkan Produk

- [ ] Nama, kategori, dan slug jelas tanpa singkatan membingungkan.
- [ ] Minimal 3 foto 4:3 bersih sudah terunggah (foto pertama menjadi sampul kartu).
- [ ] Kunci `processor`, `ram`, `storage`, `display` terisi lengkap.
- [ ] Harga & stok sesuai gudang aktual.
- [ ] Bidang bahasa Inggris (`name_en`, `description_en`) sudah terisi.
