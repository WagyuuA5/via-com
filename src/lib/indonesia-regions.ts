/**
 * Data 38 Provinsi Indonesia (Kepmendagri terbaru: 38 provinsi termasuk 4 provinsi Papua baru).
 * Sumber terbuka rujukan: cahyadsn/wilayah (https://github.com/cahyadsn/wilayah — Lisensi MIT,
 * mengacu Kepmendagri No. 100.1.1-6117 Tahun 2022 & pemutakhiran 38 provinsi).
 *
 * Dirancang ringkas & dimuat bertahap (lazy) agar tidak membengkakkan bundel klien.
 * Bila kabupaten/kota atau kecamatan tidak ditemukan pada daftar cepat, pelanggan
 * selalu dapat mengetik alamat lengkap secara manual.
 */

export type IndonesiaProvince = {
  code: string;
  name: string;
  cities: readonly string[];
};

export const INDONESIA_REGIONS_META = {
  source: "cahyadsn/wilayah (Kepmendagri 38 Provinsi)",
  license: "MIT",
  provinceCount: 38,
} as const;

export const INDONESIA_PROVINCES: readonly IndonesiaProvince[] = [
  { code: "11", name: "Aceh", cities: ["Kota Banda Aceh", "Kota Lhokseumawe", "Kota Langsa", "Kab. Aceh Besar", "Kab. Pidie"] },
  { code: "12", name: "Sumatera Utara", cities: ["Kota Medan", "Kota Binjai", "Kota Pematangsiantar", "Kab. Deli Serdang", "Kota Tebing Tinggi"] },
  { code: "13", name: "Sumatera Barat", cities: ["Kota Padang", "Kota Bukittinggi", "Kota Payakumbuh", "Kota Pariaman", "Kab. Agam"] },
  { code: "14", name: "Riau", cities: ["Kota Pekanbaru", "Kota Dumai", "Kab. Kampar", "Kab. Siak", "Kab. Bengkalis"] },
  { code: "15", name: "Jambi", cities: ["Kota Jambi", "Kota Sungai Penuh", "Kab. Muaro Jambi", "Kab. Bungo", "Kab. Batanghari"] },
  { code: "16", name: "Sumatera Selatan", cities: ["Kota Palembang", "Kota Lubuklinggau", "Kota Prabumulih", "Kab. Banyuasin", "Kab. Ogan Ilir"] },
  { code: "17", name: "Bengkulu", cities: ["Kota Bengkulu", "Kab. Rejang Lebong", "Kab. Bengkulu Utara", "Kab. Seluma"] },
  { code: "18", name: "Lampung", cities: ["Kota Bandar Lampung", "Kota Metro", "Kab. Lampung Selatan", "Kab. Lampung Tengah", "Kab. Pesawaran"] },
  { code: "19", name: "Kepulauan Bangka Belitung", cities: ["Kota Pangkalpinang", "Kab. Bangka", "Kab. Belitung", "Kab. Bangka Tengah"] },
  { code: "21", name: "Kepulauan Riau", cities: ["Kota Batam", "Kota Tanjungpinang", "Kab. Bintan", "Kab. Karimun"] },
  { code: "31", name: "DKI Jakarta", cities: ["Kota Jakarta Pusat", "Kota Jakarta Utara", "Kota Jakarta Barat", "Kota Jakarta Selatan", "Kota Jakarta Timur", "Kab. Kepulauan Seribu"] },
  { code: "32", name: "Jawa Barat", cities: ["Kota Bandung", "Kota Bekasi", "Kota Bogor", "Kota Depok", "Kota Cimahi", "Kota Cirebon", "Kota Tasikmalaya", "Kota Sukabumi", "Kab. Bekasi", "Kab. Bogor", "Kab. Bandung", "Kab. Karawang", "Kab. Purwakarta"] },
  { code: "33", name: "Jawa Tengah", cities: ["Kota Semarang", "Kota Surakarta", "Kota Magelang", "Kota Pekalongan", "Kota Tegal", "Kota Salatiga", "Kab. Banyumas", "Kab. Cilacap", "Kab. Kudus", "Kab. Klaten"] },
  { code: "34", name: "DI Yogyakarta", cities: ["Kota Yogyakarta", "Kab. Sleman", "Kab. Bantul", "Kab. Kulon Progo", "Kab. Gunungkidul"] },
  { code: "35", name: "Jawa Timur", cities: ["Kota Surabaya", "Kota Malang", "Kota Kediri", "Kota Madiun", "Kota Mojokerto", "Kota Pasuruan", "Kota Probolinggo", "Kota Batu", "Kab. Sidoarjo", "Kab. Gresik", "Kab. Jember", "Kab. Banyuwangi"] },
  { code: "36", name: "Banten", cities: ["Kota Tangerang", "Kota Tangerang Selatan", "Kota Serang", "Kota Cilegon", "Kab. Tangerang", "Kab. Serang", "Kab. Lebak", "Kab. Pandeglang"] },
  { code: "51", name: "Bali", cities: ["Kota Denpasar", "Kab. Badung", "Kab. Gianyar", "Kab. Tabanan", "Kab. Buleleng"] },
  { code: "52", name: "Nusa Tenggara Barat", cities: ["Kota Mataram", "Kota Bima", "Kab. Lombok Barat", "Kab. Lombok Tengah", "Kab. Sumbawa"] },
  { code: "53", name: "Nusa Tenggara Timur", cities: ["Kota Kupang", "Kab. Manggarai Barat", "Kab. Sikka", "Kab. Ende", "Kab. Sumba Timur"] },
  { code: "61", name: "Kalimantan Barat", cities: ["Kota Pontianak", "Kota Singkawang", "Kab. Kubu Raya", "Kab. Ketapang", "Kab. Sintang"] },
  { code: "62", name: "Kalimantan Tengah", cities: ["Kota Palangka Raya", "Kab. Kotawaringin Timur", "Kab. Kotawaringin Barat", "Kab. Kapuas"] },
  { code: "63", name: "Kalimantan Selatan", cities: ["Kota Banjarmasin", "Kota Banjarbaru", "Kab. Banjar", "Kab. Tanah Bumbu", "Kab. Tabalong"] },
  { code: "64", name: "Kalimantan Timur", cities: ["Kota Balikpapan", "Kota Samarinda", "Kota Bontang", "Kab. Kutai Kartanegara", "Kab. Penajam Paser Utara"] },
  { code: "65", name: "Kalimantan Utara", cities: ["Kota Tarakan", "Kab. Bulungan", "Kab. Nunukan", "Kab. Malinau"] },
  { code: "71", name: "Sulawesi Utara", cities: ["Kota Manado", "Kota Bitung", "Kota Tomohon", "Kota Kotamobagu", "Kab. Minahasa"] },
  { code: "72", name: "Sulawesi Tengah", cities: ["Kota Palu", "Kab. Donggala", "Kab. Banggai", "Kab. Morowali", "Kab. Poso"] },
  { code: "73", name: "Sulawesi Selatan", cities: ["Kota Makassar", "Kota Parepare", "Kota Palopo", "Kab. Gowa", "Kab. Maros", "Kab. Bone"] },
  { code: "74", name: "Sulawesi Tenggara", cities: ["Kota Kendari", "Kota Baubau", "Kab. Konawe", "Kab. Kolaka"] },
  { code: "75", name: "Gorontalo", cities: ["Kota Gorontalo", "Kab. Gorontalo", "Kab. Bone Bolango", "Kab. Pohuwato"] },
  { code: "76", name: "Sulawesi Barat", cities: ["Kab. Mamuju", "Kab. Polewali Mandar", "Kab. Majene", "Kab. Mamasa"] },
  { code: "81", name: "Maluku", cities: ["Kota Ambon", "Kota Tual", "Kab. Maluku Tengah", "Kab. Buru"] },
  { code: "82", name: "Maluku Utara", cities: ["Kota Ternate", "Kota Tidore Kepulauan", "Kab. Halmahera Barat", "Kab. Halmahera Tengah"] },
  { code: "91", name: "Papua", cities: ["Kota Jayapura", "Kab. Jayapura", "Kab. Biak Numfor", "Kab. Kepulauan Yapen"] },
  { code: "92", name: "Papua Barat", cities: ["Kab. Manokwari", "Kab. Fakfak", "Kab. Kaimana", "Kab. Teluk Bintuni"] },
  { code: "93", name: "Papua Selatan", cities: ["Kab. Merauke", "Kab. Boven Digoel", "Kab. Mappi", "Kab. Asmat"] },
  { code: "94", name: "Papua Tengah", cities: ["Kab. Nabire", "Kab. Mimika", "Kab. Paniai", "Kab. Puncak Jaya"] },
  { code: "95", name: "Papua Pegunungan", cities: ["Kab. Jayawijaya", "Kab. Yahukimo", "Kab. Pegunungan Bintang", "Kab. Tolikara"] },
  { code: "96", name: "Papua Barat Daya", cities: ["Kota Sorong", "Kab. Sorong", "Kab. Raja Ampat", "Kab. Sorong Selatan"] },
] as const;

export type RegionSuggestion = {
  province: string;
  city: string;
  label: string;
};

export function searchIndonesiaRegions(
  query: string,
  limit = 10
): RegionSuggestion[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const results: RegionSuggestion[] = [];
  for (const prov of INDONESIA_PROVINCES) {
    const provMatch = prov.name.toLowerCase().includes(q);
    for (const city of prov.cities) {
      if (provMatch || city.toLowerCase().includes(q)) {
        results.push({
          province: prov.name,
          city,
          label: `${city}, ${prov.name}`,
        });
        if (results.length >= limit) return results;
      }
    }
  }
  return results;
}

export type ShippingStatus =
  | "pending_quote"
  | "quoted"
  | "appealed"
  | "approved"
  | "cancelled";

export const MAX_SHIPPING_APPEALS = 3;
