# Dokumentasi Sumber Logo Mitra — Via Computama (Fase 21)

Tanggal pengambilan & verifikasi domain: **2026-12-26**

Seluruh berkas logo disimpan dalam format **WebP latar transparan** yang ringan di `public/images/partners/` dan hanya diambil langsung dari situs resmi masing-masing perusahaan (tanpa situs pihak ketiga dan tanpa menggambar ulang bentuk logo).

## Daftar Mitra & Sumber Resmi

| No | Nama Mitra | Situs Resmi Terverifikasi | URL Aset Logo Resmi | Berkas Lokal (`public/images/partners/`) | Ukuran & Dimensi | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **PT Personel Alih Daya Tbk (Persada)** | `https://www.persada.id` | `https://www.persada.id/images/logo-persada.png` | `persada.webp` | `277×101` (`5,5 kB`) | Terpasang (`2026-12-26`) |
| 2 | **PT Bach Multi Global Tbk** | `https://bachgroup.co.id` | `https://bachgroup.co.id/wp-content/uploads/2026/02/Group-1.png` (warna resmi `#283880` diverifikasi dari `https://bachgroup.co.id/wp-content/uploads/2026/02/cropped-Favicon-5-270x270.png`) | `bach-multi-global.webp` | `347×140` (`17,8 kB`) | Terpasang (`2026-12-26`) |
| 3 | **PT Huawei Tech Investment** | `https://www.huawei.com` | `https://www.huawei.com/-/media/hcomponent-header/1.0.1.20261224083052/component/img/huawei_logo.png` | `huawei.webp` | `266×58` (`3,7 kB`) | Terpasang (`2026-12-26`) |
| 4 | **Surge (PT Solusi Sinergi Digital Tbk)** | `https://www.surge.co.id` | `https://www.surge.co.id/_next/static/media/main_logo.6c7f4a17.png` | `surge.webp` | `255×160` (`20,4 kB`) | Terpasang (`2026-12-26`) |
| 5 | **iForte (PT Iforte Solusi Infotek)** | `https://www.iforte.id` | `https://www.iforte.id/media/company-logo/new-iforte.png` | `iforte.webp` | `647×140` (`12,8 kB`) | Terpasang (`2026-12-26`) |
| 6 | **PT Putra Mulia Telecommunication (PMT)** | `https://pmt.co.id` | `https://pmt.co.id/cp/uploads/setting/PMT%20LOGO_1747989937.PNG` | `pmt.webp` | `185×53` (`4,6 kB`) | Terpasang (`2026-12-26`) |

## Catatan Pemrosesan Teknis (Tanpa Menggambar Ulang)

1. **Persada (`persada.webp`) & Huawei (`huawei.webp`)**: Aset PNG resmi sudah berlapis alpha transparan; hanya dipangkas ruang kosong tepi (`trim`) dan dikompresi ke WebP lossless/near-lossless.
2. **PT Bach Multi Global Tbk (`bach-multi-global.webp`)**: Header situs resmi `bachgroup.co.id` berlatar gelap sehingga aset PNG bawaan memakai piksel putih dengan kanal alpha bertingkat (dua nada pada simbol infinity). Kanal alpha asli dipertahankan 1:1 tanpa mengubah bentuk, sedangkan nilai warna dipetakan ke biru navy resmi `#283880` dari ikon resmi situs yang sama agar terbaca di latar putih beranda.
3. **Surge (`surge.webp`) & PT Putra Mulia Telecommunication (`pmt.webp`)**: Latar putih solid (`#FFFFFF`) pada PNG resmi dihapus secara matematis (*unmultiply alpha*) menjadi alpha transparan dengan mempertahankan warna dan bentuk asli tanpa tepi putih.
4. **iForte (`iforte.webp`)**: Latar hitam solid (`#000000`) pada PNG resmi dilepas (*unmultiply alpha*) menjadi transparan bersih dengan mempertahankan warna kuning-emas asli `#F7C600` tanpa tepi hitam.

## Pengelolaan Melalui Panel Admin

Daftar logo mitra dikelola dari **`/admin/konten` → Tab `Logo Klien`** (tabel `public.client_logos`):
- Admin dapat **menambah** logo baru (unggah PNG/JPG/WebP ke bucket `site-assets` atau mengisi path lokal `/images/partners/...`), **mengganti/mengedit**, **mengurutkan** (`↑` / `↓`), **menonaktifkan sementara**, dan **menghapus/mengarsipkan** logo kapan saja.
