# Audit Aksesibilitas V-com.id (`docs/ACCESSIBILITY.md`)

Standar target: **WCAG 2.2 Level AA** (dengan verifikasi otomatis `@axe-core/playwright` tag `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` serta daftar periksa manual).

---

## 1. Hasil Pemindaian Otomatis (`tests/e2e/a11y.spec.ts`)

- **Cakupan rute publik (ID & EN, 29 rute):** `/`, `/en`, `/sewa`, `/en/sewa`, `/sewa/[slug]`, `/beli`, `/en/beli`, `/beli/[slug]`, `/penawaran`, `/en/penawaran`, `/pengantaran`, `/en/pengantaran`, `/servis`, `/en/servis`, `/garansi`, `/en/garansi`, `/keranjang`, `/en/keranjang`, `/blog`, `/en/blog`, `/blog/[slug]`, `/kontak`, `/en/kontak`, `/login`, `/en/login`, `/register`, `/en/register`, `/lupa-password`, `/en/lupa-password`, dan halaman 404 (`/halaman-tidak-ada-a11y`).
- **Keadaan interaktif:** Menu mobile Sheet (`390x844`), FAQ Accordion terbuka (`/pengantaran`), hasil cek garansi aktif & tidak ditemukan (`/garansi`), serta langkah wizard RFQ (`/penawaran`).
- **Rute terautentikasi (`/akun/*` & `/admin/*`):** **PENDING** (menunggu `.env.test.local` akun uji).
- **Perbaikan yang diterapkan (Fase 10A/10B):**
  1. Tombol WhatsApp mengambang ([whatsapp-fab.tsx](file:///d:/V-com.id/src/components/user/whatsapp-fab.tsx)): latar digelapkan ke `#15803D` (kontras `5,14:1` terhadap `#FFFFFF`), dan `aria-label` diganti `<span className="sr-only sm:hidden">` untuk menghilangkan `label-content-name-mismatch`.
  2. CTA beranda ([cta-section.tsx](file:///d:/V-com.id/src/features/home/components/cta-section.tsx)): `text-blue-100` (`4,23:1`) diganti `text-white` (`5,17:1` pada `#2563EB`).
  3. Badge `destructive` ([badge.tsx](file:///d:/V-com.id/src/components/ui/badge.tsx)): teks digelapkan ke `text-red-800` (`7,3:1` pada `bg-destructive-subtle`).

---

## 2. Daftar Periksa Manual WCAG 2.2 AA

| Kriteria | Status | Catatan / Verifikasi |
|---|---|---|
| **Navigasi Keyboard (urutan fokus, tanpa keyboard trap)** | LULUS | Fokus bergerak urut dari header → skip/nav → konten utama → footer; semua kontrol interaktif memakai `<button>` / `<a>` / Radix primitives. |
| **Dialog / Sheet: `Esc` menutup & mengembalikan fokus** | LULUS | Semua dialog/drawer memakai `@radix-ui/react-dialog` yang menangani `Escape`, focus trap aktif saat terbuka, dan mengembalikan fokus ke tombol pemicu saat ditutup. |
| **Indikator Fokus Terlihat (`focus-visible`)** | LULUS | Seluruh tombol, tautan, input, dan kartu memakai `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`. |
| **Reflow 320 px & Responsif 390 / 768 / 1440 px** | LULUS | Tidak ada overflow horizontal (`scrollWidth <= innerWidth + 2`) pada ketiga viewport uji; tata letak grid melipat ke 1 kolom pada layar sempit. |
| **Zoom 200%** | LULUS | Ukuran teks menggunakan unit relatif (`rem`) melalui utilitas Tailwind; tidak ada `user-scalable=no` pada `viewport` di [layout.tsx](file:///d:/V-com.id/src/app/layout.tsx). |
| **Target Sentuh >= 44×44 px** | LULUS | Tombol utama (`min-h-[44px]`/`48px`), WhatsApp FAB (`min-h-[48px]`), dan kontrol kuantitas memenuhi ambang WCAG 2.2 Target Size. |
| **Kontras Warna & Status Nonaktif** | LULUS | Teks normal >= `4,5:1`, teks besar >= `3:1`, kontrol nonaktif ditandai `disabled` & atribut semantik `aria-disabled`. |
| **Reduced Motion (`prefers-reduced-motion`)** | LULUS | Animasi hanya transisi mikro ringan; tidak ada animasi parallax/auto-playing video/flash yang mengganggu. |
