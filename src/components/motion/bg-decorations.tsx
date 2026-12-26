/**
 * Dekorasi latar halus sesuai docs/DESIGN_SPEC.md Bagian 6:
 * - Kotak miring 150 px radius 16 (gradien #e3eeff -> #f5f8ff)
 * - Lingkaran garis 160 px
 * - Lingkaran kecil 70 px
 * - Opasitas rendah, melayang naik-turun 12 px selama 8 detik, pointer-events:none,
 *   dibungkus overflow-hidden agar tidak pernah memicu scroll horizontal.
 * - Mati otomatis pada prefers-reduced-motion & data-motion="lite".
 */
export function BgDecorations() {
  return (
    <div
      aria-hidden="true"
      data-bg-decorations=""
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Kotak miring 150 px radius 16 */}
      <div
        className="vcom-bg-float absolute -top-6 -right-8 h-[150px] w-[150px] rounded-[16px] opacity-55"
        style={{
          backgroundImage: "linear-gradient(135deg, #e3eeff, #f5f8ff)",
          rotate: "14deg",
        }}
      />

      {/* Lingkaran garis 160 px */}
      <div className="vcom-bg-float-delayed absolute -bottom-12 -left-10 h-[160px] w-[160px] rounded-full border-2 border-[#0A3D91]/12 opacity-60" />

      {/* Lingkaran kecil 70 px */}
      <div
        className="vcom-bg-float absolute top-1/2 left-6 h-[70px] w-[70px] rounded-full opacity-50"
        style={{
          backgroundImage: "linear-gradient(135deg, #e3eeff, #f5f8ff)",
        }}
      />
    </div>
  );
}
