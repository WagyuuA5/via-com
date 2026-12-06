-- =============================================================================
-- DEV SEED ONLY — JANGAN JALANKAN DI PRODUKSI!
-- 3 artikel contoh bertanda DEMO untuk pengujian modul Blog (/blog).
-- =============================================================================

INSERT INTO public.posts (locale, slug, title, excerpt, content_md, tags, status, published_at, seo_title, seo_description)
VALUES
(
  'id',
  'sewa-atau-beli-laptop-perusahaan',
  'Sewa atau Beli Laptop untuk Perusahaan: Faktor yang Perlu Dipertimbangkan',
  'Panduan praktis membantu tim IT dan procurement menimbang kebutuhan arus kas, siklus proyek, dan pemeliharaan perangkat saat memilih sewa atau beli.',
  E'## Menentukan Kebutuhan Durasi & Skala Tim\n\nSebelum memutuskan antara menyewa atau membeli perangkat kerja, identifikasi apakah kebutuhan bersifat jangka pendek (proyek, pelatihan, event, atau tim kontrak) atau jangka panjang.\n\n## Pertimbangan Arus Kas (OPEX vs CAPEX)\n\nPenyewaan umumnya masuk ke biaya operasional (OPEX) yang lebih mudah diprediksi setiap bulan, sedangkan pembelian membutuhkan belanja modal (CAPEX) di awal.\n\n## Pemeliharaan dan Penggantian Unit\n\nPada skema sewa korporat, beban penanganan kerusakan perangkat keras dan pengelolaan stok cadangan biasanya dibantu oleh penyedia layanan sehingga tim IT internal dapat fokus pada operasional inti.',
  ARRAY['sewa-korporat', 'procurement', 'panduan'],
  'published',
  now() - interval '5 days',
  'Sewa atau Beli Laptop untuk Perusahaan | V-com',
  'Pertimbangan utama antara menyewa dan membeli laptop untuk kebutuhan tim korporat.'
),
(
  'id',
  'checklist-spesifikasi-laptop-kerja-tim',
  'Checklist Spesifikasi Laptop Kerja untuk Berbagai Divisi Tim',
  'Ringkasan poin penting memilih prosesor, RAM, penyimpanan SSD, dan port konektivitas sesuai beban kerja tiap divisi.',
  E'## Tim Administrasi & Operasional\n\nUntuk pekerjaan dokumen, spreadsheet, rapat video, dan aplikasi web, prioritaskan RAM minimal 16 GB, SSD NVMe, kamera jernih, dan daya tahan baterai yang baik.\n\n## Tim Pengembangan Perangkat Lunak (Engineering)\n\nPertimbangkan prosesor multi-core generasi modern, RAM 16–32 GB, serta layar Full HD anti-glare agar nyaman dipakai dalam durasi panjang.\n\n## Tim Desain & Pengolahan Data Berat\n\nGunakan workstation dengan GPU diskrit, layar akurat warna, serta sistem pendingin memadai agar performa tetap stabil.',
  ARRAY['spesifikasi', 'laptop-bisnis', 'panduan'],
  'published',
  now() - interval '3 days',
  'Checklist Spesifikasi Laptop Kerja Tim | V-com',
  'Panduan singkat menentukan spesifikasi laptop kerja untuk tim administrasi, engineering, dan desain.'
),
(
  'id',
  'persiapan-sebelum-meminta-penawaran-sewa',
  'Apa yang Perlu Disiapkan Sebelum Meminta Penawaran Sewa Laptop',
  'Daftar data ringkas yang mempercepat penyusunan penawaran (RFQ) sewa laptop korporat agar proses pengadaan lebih lancar.',
  E'## 1. Jumlah Unit & Profil Spesifikasi\n\nSiapkan perkiraan jumlah perangkat per kategori (misalnya laptop standar untuk operasional dan workstation untuk tim desain).\n\n## 2. Tanggal Mulai & Durasi Sewa\n\nCantumkan rencana tanggal pengiriman dan perkiraan lama sewa dalam hari atau bulan agar ketersediaan stok dapat dipastikan lebih cepat.\n\n## 3. Lokasi Pengantaran & Kontak PIC\n\nSertakan alamat gedung/kantor serta kontak PIC yang dapat dihubungi untuk koordinasi serah terima dan verifikasi spesifikasi.',
  ARRAY['rfq', 'sewa-korporat', 'tips'],
  'published',
  now() - interval '1 day',
  'Persiapan Sebelum Meminta Penawaran Sewa Laptop | V-com',
  'Daftar hal yang perlu disiapkan tim procurement sebelum mengajukan RFQ sewa laptop korporat.'
)
ON CONFLICT (locale, slug) DO NOTHING;
