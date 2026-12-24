# Spesifikasi Desain dan Fitur Ulasan — Via Computer

Disusun oleh Claude · 24 Desember 2026 · untuk agent pelaksana

## 0. Cara kerja wajib (baca dulu)

Kamu tidak menerima gambar. Dokumen ini satu-satunya acuan visual dan melengkapi prompt Fase 15; bila bertentangan, dokumen ini yang berlaku.

- Jangan berimprovisasi: jangan mengganti warna, ukuran, font, urutan, atau menambah elemen. Bila ada yang tidak disebut, ikuti pola komponen terdekat dan catat sebagai asumsi.
- Ukuran dalam CSS px adalah perkiraan dari screenshot referensi. Warna mengikuti tabel di bagian 1.
- Kerjakan per tahap: (1) token, (2) navbar, (3) kontak, (4) ulasan dan testimoni, (5) tombol bantuan dan halaman lain. Setelah tiap tahap, tampilkan screenshot 1536 dan 390 px serta tabel target vs hasil ukur, lalu BERHENTI menunggu persetujuan.
- Logo dari `public/brand/`. Dilarang memakai logo, foto, teks, atau data Persada.
- Tanpa deploy atau merge, tanpa service role key, hanya project v-com-id, perubahan database lewat migration baru, semua gratis.
- Hapus teks "(data wilayah Kepmendagri)"; kalimat berhenti di "Indonesia".

## 1. Token desain

Tema terang dan cerah. Font Poppins 400, 500, 600, 700 lewat `next/font`.

| Token | Nilai | Pemakaian |
| --- | --- | --- |
| primary | `#0A3D91` | ikon, tautan, garis judul, kutipan, titik aktif |
| primary-deep | `#061B45` | tombol Kirim Pesan, footer |
| header-from / header-to | `#061B45` / `#0A3D91` | gradien header halaman |
| cta-from / cta-to | `#FF8A00` / `#FFC400` | tombol utama, teks `#061B45` |
| more-from / more-to | `#0A3D91` / `#1268D3` | tombol Lihat Semua, teks putih |
| dot-idle | `#C5D3EA` | titik carousel tidak aktif |
| star | `#FFB000` | bintang |
| accent-yellow | `#FF8A00` | garis kecil dan lencana |
| accent-soft / accent-text | `#FFF4E5` / `#9A4D00` | latar dan teks tag |
| fab-from / fab-to | `#061B45` / `#0A3D91` | tombol bantuan, ikon putih |
| whatsapp | `#157F3C` | tombol WhatsApp, teks putih |
| heading | `#0B1220` | judul |
| body | `#475569` | isi |
| muted | `#64748B` | subjudul, jabatan |
| border | `#E2E8F0` | input dan kartu |
| surface / surface-tint | `#FFFFFF` / `#F5F8FD` | latar |

Palet diambil dari logo Via Computer. Dilarang memakai biru `#0D6EFD`, gradien biru-ungu, warna ungu, gradien oranye-merah, atau tombol bantuan hijau.

- Container: maksimal 1320 px, padding samping 12 px (HP 16 px).
- Radius: input 8, kartu 10, peta 12, tombol pil 999.
- Bayangan kartu: `0 2px 12px rgba(17,24,39,.08)`. Bayangan tombol: `0 6px 16px rgba(10,61,145,.22)`.
- Jarak antar section: 64 px desktop, 40 px HP.
- Judul section: 32 px bobot 700, di tengah; 12 px di bawahnya garis 50×4 px warna primary; 16 px di bawahnya subjudul 15 px muted (`#56657A` di atas surface-tint). HP: judul 24 px.

## 2. Navbar

Tinggi 76 px, latar putih, lengket, garis bawah 1 px. Setelah scroll lebih dari 8 px: latar `rgba(255,255,255,.82)`, `backdrop-filter: blur(12px)`, bayangan halus; transisi 200 ms. Tanpa dukungan blur: putih solid.

Urutan kiri ke kanan:

1. Logo Via Computer (wordmark), tinggi 28 px.
2. Menu 15 px bobot 500, tiap item: ikon 16 px primary, jarak 8 px, label, panah kecil bila ada dropdown. Jarak antar item 28 px. Isi: Perusahaan (Profil, Visi Misi, Klien), Layanan (Sewa, Jual, Servis, Garansi, Pengantaran), Produk, Berita. Tanpa item menu Hubungi; cukup tombol "Hubungi Kami" ke /kontak.
3. Bahasa: bendera 22×15 px dibuat dengan SVG, teks "ID" atau "EN" bobot 600, panah.
4. Kolom "Cari...": lebar 200 px, tinggi 40, pil, latar `#f8f9fa`, border, ikon kaca pembesar primary di kanan. Berfungsi mencari produk dan artikel.
5. Keranjang dan Masuk sebagai ikon 40 px.
6. Tombol "Hubungi Kami": tinggi 40, lebar sekitar 160, pil, gradien cta 90°, teks `#061B45` 15 px bobot 600, ikon amplop, bayangan tombol. Hover naik 2 px.

Di bawah 1200 px: menu menjadi hamburger dengan panel geser dan akordeon; pencarian dan bahasa masuk panel.

## 3. Halaman Hubungi Kami (/kontak)

### 3.1 Header halaman

Tinggi 220 px (HP 160), gradien header 90° dengan garis kotak halus `rgba(255,255,255,.06)` setiap 50 px. Judul "Hubungi Kami" putih 40 px (HP 28), garis accent-yellow 50×4 px di bawahnya, satu kalimat pengantar putih 80%.

### 3.2 Tata letak

Satu kolom memanjang, lebar maksimal 1100 px, di tengah, jarak antar blok 32 px. Urutan: (1) peta selebar penuh, (2) kartu informasi dengan empat butir berjajar (alamat, telepon, email, jam), (3) formulir selebar penuh. Di HP semua butir bertumpuk. Jangan membuat dua kolom kiri-kanan.

### 3.3 Formulir "Kirim Pesan"

Kartu putih, padding 24 px, bayangan kartu.

- Judul: ikon pesawat kertas primary 24 px + "Kirim Pesan" 26 px bobot 700; jarak bawah 28 px.
- Label 14 px bobot 600 warna `#495057`; bintang wajib merah `#dc3545`.
- Input tinggi 40 px, border 1 px, radius 8; fokus: border primary dan cincin `0 0 0 4px rgba(10,61,145,.18)`.
- Baris 1: Nama Lengkap* dan Nama Perusahaan (dua kolom, celah 16). Baris 2: Email* dan Telepon. Baris 3: Subjek* (select "Pilih Subjek"). Baris 4: Pesan* (tinggi 112). Lalu centang persetujuan privasi*.
- Pilihan subjek: Sewa, Pembelian, Servis, Garansi, Pengantaran, Kerja Sama, Pengaduan, Lainnya.
- Tombol "Kirim Pesan" di tengah: 192×40, pil, primary-deep, ikon pesawat, bayangan tombol. HP: lebar penuh.
- Keadaan: memuat (tombol nonaktif + spinner), sukses (kartu konfirmasi), gagal (pesan di bawah kolom).
- Data disimpan di tabel `contact_messages` yang sudah ada, dengan batas laju dan Turnstile; admin memberi status baru, diproses, selesai.

### 3.4 Peta

- Jangan memakai iframe atau peta interaktif. Gunakan gambar screenshot Google Maps `public/brand/peta-via-computer.webp` yang disediakan pemilik; admin dapat menggantinya.
- Lebar penuh, tinggi 360 px desktop dan 220 px HP, `object-fit: cover`, radius 12. Logo dan atribusi Google pada screenshot tidak boleh terpotong.
- Klik gambar atau tombol "Buka di Maps" membuka listing "ViaComputer", Jl. Inpres XI No.54.
- Bila berkas belum ada, tampilkan kartu alamat dengan tombol tersebut, tanpa kotak abu-abu rusak, dan laporkan PENDING.

### 3.5 Kartu informasi

Padding 20, bayangan kartu.

- Judul: ikon gedung + "Via Computer" 20 px bobot 700 warna primary.
- Butir (ikon 16 px primary-deep, teks 14 px body):
  - Jl. Inpres XI No. 54, RT 05/RW 08, Larangan, Kota Tangerang, Banten 15154
  - +62 857-1111-7108
  - viacomputertangerang@gmail.com (tautan primary)
  - Jam operasional dari pengaturan admin, jangan ditulis tetap
- Semua nilai berasal dari pengaturan admin.

## 4. Fitur ulasan pelanggan

### 4.1 Sisi pelanggan

- Tombol "Tulis Ulasan" ada di halaman akun (pada pesanan, sewa, atau tiket servis yang selesai), di halaman detail produk, dan di halaman ulasan.
- Wajib masuk. Kolom: rating 1 sampai 5 (bintang, bisa dipakai keyboard), jenis layanan, isi 20 sampai 600 karakter, nama tampil, jabatan dan perusahaan (opsional), centang izin publikasi.
- Satu ulasan per transaksi. Ulasan yang terkait transaksi selesai diberi lencana "Terverifikasi".
- Pelanggan melihat statusnya (menunggu, tayang, ditolak beserta alasan) dan dapat mengedit atau menghapus; hasil edit ditinjau ulang.

### 4.2 Sisi admin (/admin/ulasan)

- Daftar dengan filter status, rating, jenis, dan pencarian; jumlah yang menunggu tampil di menu; notifikasi email.
- Aksi: setujui, tolak (alasan wajib), balas, sorot ke beranda, sembunyikan.
- Admin tidak boleh mengubah rating atau isi. Alasan tolak hanya: spam, kata kasar, memuat data pribadi, tidak relevan. Rating rendah bukan alasan.
- Semua aksi masuk audit log.

### 4.3 Database dan keamanan

Migration baru tabel `reviews` dengan RLS: publik hanya membaca yang disetujui (tanpa email atau id pengguna), pemilik mengelola miliknya, hanya admin mengubah status. Penulisan lewat RPC dengan batas laju. Tes RLS per kasus. Ulasan contoh hanya boleh mengikuti aturan data contoh di bagian 8.

## 5. Tampilan ulasan di beranda

- Judul "Testimoni Klien", subjudul "Apa kata mereka tentang layanan kami", gaya judul section.
- Kartu: 3 per baris desktop, 2 di bawah 992, 1 di bawah 640; celah 20; tinggi sama, minimal 300 px; padding 24; border 1 px; radius 10.
- Isi kartu: bintang 15 px di kiri atas (kosong berupa garis tepi); tanda kutip primary 36 px di kanan atas; teks miring 15 px diapit tanda petik; ruang fleksibel; garis pemisah 1 px; foto atau inisial bulat 46 px; nama 15 px bobot 700; "jabatan, perusahaan" 13 px muted.
- Titik carousel: 10 px (aktif 13 px primary, lainnya dot-idle), celah 12, 24 px di bawah kartu.
- Tombol "Lihat Semua Ulasan →": 250×40, pil, gradien more, 28 px di bawah titik, menuju /ulasan.
- Geser otomatis tiap 6 detik, berhenti saat hover atau fokus, bisa digeser dengan jari dan keyboard.
- Hanya ulasan disetujui dan disorot. Bila belum ada, sembunyikan seluruh section.

## 6. Tombol bantuan dan dekorasi

- Tombol mengambang: lingkaran 60 px, kanan 24, bawah 24, gradien fab 135°, ikon headset putih 28 px, cincin luar `rgba(255,138,0,.4)` berdenyut 2 detik. Klik: Admin 1, Admin 2, Formulir Kontak. Di HP naik di atas navigasi bawah.
- Dekorasi latar: kotak miring 150 px radius 16 (gradien `#e3eeff` ke `#f5f8ff`), lingkaran garis 160 px, lingkaran kecil 70 px; opasitas rendah, melayang naik turun 12 px selama 8 detik, `pointer-events:none`, tidak memicu scroll samping.
- Animasi masuk: fade naik 16 px, 600 ms, bertahap 100 ms. Semua gerak mati pada reduced-motion.

## 7. Daftar periksa selesai

- Warna dan ukuran sesuai tabel; selisih ukuran maksimal 4 px, atau jelaskan.
- Tidak ada teks keluar bingkai pada 360, 768, 1280, 1536, 1920.
- 0 error console; ID dan EN lengkap; axe lulus; CLS maksimal 0,02.
- Peta menunjuk toko yang benar; formulir dan ulasan masuk ke admin.
- Lint, type-check, test, RLS, build, E2E lulus; yang tidak bisa diuji ditulis PENDING.

## 8. Revisi Fase 16

Branch `feat/phase-16-simplify` dari branch Fase 15. Bagian ini berlaku bila bertentangan dengan bagian lain.

### 8.1 Hapus dan sederhanakan

- Hapus lencana "Corporate IT Hardware Solutions · B2B & B2C" dan kartu "V-com Enterprise Fleet / Enterprise Readiness" di hero, termasuk klaim "500+" dan "1 Hari", di ID dan EN.
- HP: hero hanya judul maksimal 3 baris, satu kalimat maksimal 15 kata, dan dua tombol.
- HP: deskripsi kartu maksimal 2 baris, paragraf maksimal 2 kalimat, rincian panjang masuk "Selengkapnya". Halaman hukum tidak dipotong.
- Bahasa sehari-hari, tanpa istilah seperti B2B, B2C, atau procurement. Menu bawah tetap 5 ikon.

### 8.2 Tombol dan banner ajakan

- "Hubungi Kami" dan "Form Konsultasi" selalu satu baris (`white-space: nowrap`).
- Banner "Butuh Penawaran Sewa Laptop?" dibuat cerah: latar `#F5F8FD` ke putih, border, radius 16, judul `#0B1220`, satu kalimat, tombol oranye "Minta Penawaran" dan tombol hijau "WhatsApp" setinggi 48 px. Judul gelap di atas latar gelap tidak boleh ada lagi. HP: tombol selebar penuh.

### 8.3 Berita

- Admin dapat menambah, mengubah, menghapus, menjadwalkan, dan mengunggah gambar cover (16:9) untuk setiap berita.
- Kategori dikelola admin, misalnya Servis, Sewa, Produk, Tips.
- Kartu: cover, kategori, judul 2 baris, ringkasan 2 baris, tanggal.

### 8.4 Kategori, merek, dan tipe

- Admin dapat menambah kategori, merek, tipe, dan atribut (prosesor, RAM, penyimpanan, layar) tanpa batas jumlah.
- Pengguna menyaring lewat kotak pilihan yang bisa dicari, pilih lebih dari satu, dengan jumlah produk per pilihan. Di HP memakai panel bawah.
- Daftar panjang dimuat bertahap dan bisa digulir. Jangan mengarang produk.

### 8.5 Perbaiki pemilihan wilayah (sudah dikerjakan, commit 731ecd2)

- Jangan ulangi. Pastikan perbaikan ikut terbawa ke branch berikutnya dan tesnya tetap lulus.

### 8.6 Halaman Klien

- Fungsinya membangun kepercayaan: daftar perusahaan yang pernah dilayani beserta ulasan mereka.
- Menu "Klien" membuka `/klien`, bukan Visi Misi. Isi: logo atau nama, ulasan yang disetujui, tombol "Tulis Ulasan".
- Admin mengelola nama, logo, urutan, dan tanda izin.

### 8.7 Aturan data contoh (klien, ulasan, berita)

- Ditandai `is_demo`, berlabel "Contoh", memakai nama jelas fiktif seperti "Perusahaan Contoh A". Dilarang memakai nama perusahaan atau orang nyata.
- Tampil hanya di lokal dan preview, tidak pernah di produksi, dan menjadi peringatan di `/admin/peluncuran`. Admin dapat menghapus semuanya.

### 8.8 Email dan Turnstile

- Email bisnis: viacomputertangerang@gmail.com. Siapkan relay Gmail Apps Script, SMTP Auth, dan Cloudflare Turnstile.
- Langkah yang butuh login pemilik ditulis satu per satu. Secret hanya di environment variable, tidak di repo atau chat.

### 8.9 Pengujian

1. `supabase start && supabase db reset` di lokal. Dilarang memakai `--linked`, karena menghapus database jarak jauh.
2. `npm run db:test` terhadap database lokal itu.
3. `npm run test:e2e` dengan data uji berawalan E2E-.
4. Uji unggah berkas di preview Vercel. Preview saja yang diizinkan, bukan produksi.

Yang tidak bisa dijalankan ditulis PENDING beserta perintahnya.

### 8.10 Catatan kontribusi GitHub

- Satu commit per perubahan, Conventional Commits. `git config user.email` harus email yang terhubung ke akun GitHub pemilik.
- Push branch dan buka Pull Request ke branch default. Commit baru dihitung di grafik setelah masuk branch default.
- Pemilik yang menekan merge, memakai "Create a merge commit", bukan squash. Sebelumnya pastikan merge tidak otomatis men-deploy produksi tanpa disengaja.
