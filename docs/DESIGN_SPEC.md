# Spesifikasi Desain Korporat Modern — Via Computer (`docs/DESIGN_SPEC.md`)

Dokumen ini mencatat hasil studi referensi tata letak korporat pada `https://persada.id` (diambil dengan Playwright pada lebar `390`, `768`, dan `1440` px; screenshot pembanding disimpan lokal di direktori scratch dan tidak dikomit) serta spesifikasi sistem desain yang diterapkan untuk **Via Computer** pada Fase 15.

> **Catatan Etika & Orisinalitas**: Studi ini hanya mengukur prinsip tipografi, ritme spasi, palet warna, radius, elevasi, dan gerak. Seluruh kode, komponen, ilustrasi SVG, teks, logo, dan konten Via Computer ditulis dari nol.

---

## 1. Pengukuran Referensi (`persada.id`, 1440 px)

| Elemen | Nilai Terukur pada Referensi |
| --- | --- |
| **Font utama** | `Poppins, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` |
| **Body** | `16px`, weight `400`, line-height `27.2px` (`1.7`), warna `#4b5563` (`rgb(75, 85, 99)`), latar `#ffffff` |
| **Hero H1** | `56px`, weight `800`, line-height `61.6px` (`1.1`), warna `#ffffff` |
| **Navbar** | Sticky, latar putih (`#ffffff`), padding vertikal `5px`, link berikon + dropdown, sakelar bahasa berbendera, input cari berbentuk pil (`Cari...`), tombol CTA pil gradien kanan |
| **Spasi antar section** | `48px` (`py-12`) hingga `64px` (`py-16`) pada desktop; section rapat `24px` |
| **Footer** | Gradien gelap `linear-gradient(135deg, #0f172a, #111827)`, teks `#ffffff`, padding atas `56px` |
| **Animasi dekoratif** | Bentuk geometris transparan (`square`, `circle`, `triangle`) melayang dengan `ease-in-out` (`14s–25s` pada referensi; disesuaikan menjadi `6s–10s` yang halus dan mati pada `reduced-motion`/di luar viewport) |
| **Tombol bantuan mengambang** | Lingkaran hijau kanan bawah berikon headset dengan efek denyut |

---

## 2. Sistem Desain Via Computer (Fase 15)

### Tipografi
- **Keluarga huruf**: `Poppins` (dimuat via `next/font/google`, bobot `400`, `500`, `600`, `700`, `800`, variabel `--font-poppins`, display `swap`).
- **Judul Hero**: `clamp(2rem, 4.2vw, 3.35rem)`, bobot `800`, line-height `1.12`, tracking `-0.025em`.
- **Judul Section**: `clamp(1.75rem, 2.5vw, 2.25rem)` (`32–36 px` di desktop), bobot `700–800`, warna navy `#111827`, dengan garis aksen biru `50 × 4 px` (`rounded-full bg-[#0d6efd]`) di bawahnya.
- **Subjudul Section**: `#6b7280`, `15–16 px`, line-height `1.65`.

### Palet Warna & Gradien
- **Biru Merek Utama**: `#0d6efd` / `#2563eb` (dominan bersama aksen oranye logo `#f97316`).
- **Gradien CTA Utama**: `linear-gradient(135deg, #0d6efd 0%, #2563eb 48%, #6610f2 100%)`.
- **Gradien Hero**: `linear-gradient(135deg, #0b2545 0%, #0d47a1 45%, #1d4ed8 80%, #2563eb 100%)` dengan pola grid halus transparan.
- **Aksen Testimoni (Ungu)**: `#6610f2` / `#7c3aed`.
- **Aksen Berita (Oranye → Merah)**: `linear-gradient(135deg, #f97316 0%, #ef4444 100%)`.
- **Tombol Konsultasi (Kuning)**: `#ffc107` (teks gelap `#111827` untuk kontras WCAG AA).
- **Tombol WhatsApp & Bantuan (Hijau)**: `#16a34a` (hover `#15803d`, teks `#ffffff`).
- **Footer Navy**: `linear-gradient(135deg, #0f172a 0%, #111827 100%)`.

### Bentuk, Elevasi & Efek Kaca
- **Tombol**: Gaya pil (`rounded-full`) untuk CTA utama/sekunder, tinggi sentuh minimal `44px`.
- **Kartu**: Radius `16px` (`rounded-2xl`), bayangan lembut berwarna biru (`0 10px 30px -12px rgba(13, 110, 253, 0.14)`).
- **Permukaan Kaca (Navbar setelah scroll & kartu kaca)**: `backdrop-filter: blur(12px)`, `background: rgba(255, 255, 255, 0.84)`, dengan cadangan solid `bg-white` (`supports-[not(backdrop-filter:blur(0))]:bg-white`).

### Gerak & Aksesibilitas
- **Fade naik saat scroll**: `translate3d(0, 18px, 0) → 0` dan `opacity 0 → 1`, durasi `560–600ms`, easing `cubic-bezier(0.22, 1, 0.36, 1)`, stagger `100ms` (maks 6 item).
- **Hover kartu layanan**: naik `8px` (`translateY(-8px)`), foto zoom `1.05` (hanya `@media (hover: hover)`).
- **Dropdown navbar**: `200ms` opacity + translateY.
- **Bentuk dekoratif melayang**: `6–10s` `ease-in-out`, dijeda saat di luar viewport dan dimatikan pada `prefers-reduced-motion` / `data-motion="lite"`.
- **Tombol bantuan mengambang**: cincin denyut CSS `transform` + `opacity`, mati pada `prefers-reduced-motion` dan `lite`.
- **Panel Admin**: **0 animasi baru**, `motion.css` tidak dimuat di bundel `/admin`.

---

## 3. Atribusi Data Wilayah Indonesia

Dataset wilayah lengkap yang digunakan pada fitur pengantaran (`public/data/wilayah/`, dimuat malas per provinsi agar bundel JS tetap ringan):
- **Sumber**: `cahyadsn/wilayah` (mengacu Kepmendagri terbaru)
- **Lisensi**: MIT License
- **Cakupan**: **38 provinsi**, **514 kabupaten/kota**, dan **7.285 kecamatan** seluruh Indonesia.
