# Sistem Gerak Sisi Pelanggan (`docs/MOTION.md`)

Panduan resmi sistem animasi V-com.id (Fase 11A). Seluruh kode dan CSS gerak **hanya** dimuat pada layout pelanggan (`src/app/[locale]/(user)/layout.tsx`) dan **tidak pernah** masuk ke bundel panel admin (`/admin/**`).

---

## 1. Prinsip Wajib

1. **Hanya properti GPU-composited (`transform` & `opacity`):** dilarang menganimasikan `width`, `height`, `top`, `left`, `margin`, `padding`, atau `filter: blur(...)` pada elemen besar.
2. **Tanpa pustaka animasi eksternal:** CSS murni lebih dulu; JavaScript seminimal mungkin (`IntersectionObserver`, `requestAnimationFrame` untuk `CountUp`). Penambahan bundel sangat kecil (< 6 kB).
3. **Progressive enhancement (konten selalu terlihat tanpa JS):** CSS statis tidak pernah menyembunyikan konten. Atribut `data-reveal="hidden"` hanya ditambahkan via JS pada elemen di **bawah lipatan** (*below the fold*) yang belum berpotongan dengan viewport.
4. **Elemen LCP & atas lipatan tanpa penundaan:** judul hero (`h1`), subjudul, dan CTA utama langsung dirender dengan `opacity: 1` tanpa `Reveal`. Animasi hero hanya berupa gerak melayang sangat halus pada kartu visual sekunder.
5. **Menghormati preferensi & perangkat lemah:**
   - `prefers-reduced-motion: reduce` -> seluruh gerak dekoratif dimatikan atau menjadi transisi instan; `CountUp` langsung menampilkan angka akhir.
   - `data-motion="lite"` (otomatis bila `hardwareConcurrency <= 4`, `deviceMemory <= 4`, atau `saveData`) -> mematikan animasi dekoratif (marquee, melayang, shimmer, count-up) sambil mempertahankan umpan balik klik.
   - `?motion=off` (`data-motion="off"`) -> mematikan seluruh animasi untuk pengukuran baseline LCP.
6. **Tanpa CSP baru:** tidak ada skrip/gaya inline baru; header CSP tetap 0 pelanggaran.
7. **Panel Admin bebas animasi:** `src/styles/motion.css` dan `src/components/motion/*` dilarang diimpor dari `src/app/(admin)/**`, `src/components/admin/**`, maupun `src/features/admin/**` (dijaga oleh unit test `motion.test.ts`).

---

## 2. Token Gerak (`src/styles/motion.css`)

| Token | Nilai | Penggunaan |
|---|---|---|
| `--motion-duration-fast` | `120ms` | Umpan balik tekan tombol (`.vcom-press`), fokus, transisi mikro |
| `--motion-duration-base` | `200ms` | Hover kartu, accordion, fade-up hasil pemeriksa |
| `--motion-duration-slow` | `400ms` | Scroll reveal section/kartu, zoom gambar kartu |
| `--motion-ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Masuk elemen, reveal, lencana memantul |
| `--motion-ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Tekan tombol, perubahan keadaan cepat |
| `--motion-stagger-step` | `60ms` | Jeda stagger per kartu (maksimum 6 item: `--i` 0..5) |

---

## 3. Komponen Tersedia (`src/components/motion/`)

- `MotionProvider`: mendeteksi `reduced` / `lite` / `off` pada `<html>` (`data-motion`).
- `Reveal` & `RevealGroup`: muncul bertahap saat scroll dengan stagger `--i` (0..5), otomatis langsung tampil bila sudah di atas lipatan atau tanpa JS.
- `CountUp`: hitung-naik angka metrik dengan `tabular-nums`, teks akhir sudah dirender SSR (0 CLS).
- `Marquee`: marquee logo klien CSS murni, jeda saat hover/fokus, otomatis kosong bila tidak ada logo.
- `ScrollHeader`: header sticky yang berubah tampilan menggunakan sentinel `IntersectionObserver` (0 scroll layout read).
- `ScrollProgress`: bilah progres baca tipis (`transform: scaleX`) di artikel blog.
- `RouteProgress`: bilah tipis saat navigasi antar rute internal.
- `SuccessCheck`: ikon centang SVG stroke untuk konfirmasi sukses formulir.

---

## 4. Cara Menambah Animasi Baru dengan Aman

1. Gunakan token dari `src/styles/motion.css`; jangan menaruh keyframes di `globals.css`.
2. Bungkus blok di bawah lipatan dengan `<Reveal index={i}>` (jangan bungkus hero atau elemen LCP).
3. Pastikan perilaku saat `prefers-reduced-motion: reduce`, `data-motion="lite"`, dan JavaScript mati tetap fungsional dan terbaca penuh.
4. Jalankan `npx playwright test tests/perf/motion-budget.spec.ts` untuk memastikan seluruh ambang (CLS, LCP, jank, long task, reduced-motion, no-JS) tetap hijau.

---

## 5. Daftar Larangan

- DILARANG mengimpor `src/styles/motion.css` atau `@/components/motion` ke file admin atau `src/app/layout.tsx` / `globals.css`.
- DILARANG menganimasikan properti layout (`height`, `width`, `top`, `left`, `margin`).
- DILARANG menunda render elemen LCP atau menyembunyikan teks di CSS statis tanpa JS.
- DILARANG memasang animasi pada kolom input saat pengguna mengetik.
- DILARANG menambahkan pustaka animasi besar tanpa justifikasi tertulis dan ukuran kB.
