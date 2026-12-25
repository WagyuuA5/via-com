# Sumber Regulasi & Rujukan Halaman Hukum (`docs/LEGAL_SOURCES.md`)

> **Catatan penting:** Dokumen hukum di situs Via Computama (`/kebijakan-privasi` dan `/syarat-ketentuan`, ID & EN) disusun agar selaras dengan perilaku teknis sistem nyata dan peraturan perundang-undangan Indonesia berikut. **Wajib ditinjau oleh penasihat hukum sebelum peluncuran produksi** (lihat [docs/PRELAUNCH_CHECKLIST.md](PRELAUNCH_CHECKLIST.md)); dokumen ini bukan nasihat hukum dan tidak menjamin kepatuhan hukum tanpa tinjauan profesional.

| Regulasi | Ringkasan Cakupan di Situs Via Computama | Sumber Resmi (Verifikasi Teks Terbaru) |
|---|---|---|
| **UU No. 27 Tahun 2022** tentang Pelindungan Data Pribadi (UU PDP) | Dasar pemrosesan data pribadi, hak subjek data (akses, perbaikan, penghapusan/anonimisasi via `/akun/privasi`), kewajiban pemberitahuan insiden data 3×24 jam (Pasal 46), kontak Pengendali Data | JDIH Sekretariat Negara / BPK (`peraturan.bpk.go.id`) |
| **PP No. 33 Tahun 2026** (Peraturan Pelaksanaan UU PDP, berlaku 16 Januari 2027) | Penyelarasan tata kelola persetujuan, pencatatan aktivitas pemrosesan, retensi data, dan mekanisme respons permintaan subjek data | JDIH Sekretariat Negara / Komdigi (periksa teks resmi terbaru) |
| **UU No. 8 Tahun 1999** tentang Perlindungan Konsumen (UUPK) | Hak & kewajiban konsumen dan pelaku usaha, transparansi harga/ongkir, garansi & pengembalian unit cacat, larangan pencantuman klausula baku yang menghapus hak konsumen (Pasal 18), serta kanal pengaduan **Ditjen PKTN Kementerian Perdagangan RI** | JDIH BPK (`peraturan.bpk.go.id`), Ditjen PKTN (`kemendag.go.id`) |
| **UU No. 11 Tahun 2008** jo. **UU No. 19 Tahun 2016** jo. **UU No. 1 Tahun 2024** (UU ITE) | Keabsahan transaksi elektronik, bukti elektronik (invoice, riwayat negosiasi ongkir, log audit), dan keamanan sistem elektronik | JDIH BPK (`peraturan.bpk.go.id`) |
| **PP No. 80 Tahun 2019** tentang Perdagangan Melalui Sistem Elektronik (PMSE) | Kewajiban identitas pelaku usaha (Nama: **Via Computama**, NIB, alamat, kontak), mekanisme penawaran/persetujuan elektronik, konfirmasi pesanan, dan layanan pengaduan konsumen | JDIH BPK (`peraturan.bpk.go.id`) |
| **Permendag No. 19 Tahun 2026** | Pemutakhiran ketentuan penyelenggaraan perdagangan melalui sistem elektronik & perizinan berusaha (verifikasi ketentuan operasional terbaru bersama penasihat hukum) | JDIH Kementerian Perdagangan RI (`jdih.kemendag.go.id`) |

## Keselarasan Sistem Nyata
- **Formulir persetujuan & hak subjek data:** Sudah tersedia di alur registrasi, wizard RFQ (`/penawaran`), formulir kontak (`/kontak`), dan portal permintaan akses/ekspor/penghapusan data mandiri di `/akun/privasi` (dengan eksekusi anonimisasi admin di `/admin/privasi`).
- **Identitas pelaku usaha:** Nama usaha `Via Computama` (tanpa menyebut bentuk badan hukum); **NIB** dan **Nama Penanggung Jawab** dibaca dari `app_settings.company_profile` di `/admin/pengaturan`.
- **Cookie:** Hanya cookie fungsional (sesi autentikasi Supabase & preferensi bahasa `NEXT_LOCALE`); tidak ada cookie iklan atau pelacakan pihak ketiga.
