import "@/styles/motion.css";
import { CheckCircle2, FileText, ShieldCheck, Truck } from "lucide-react";
import Image from "next/image";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { Link } from "@/lib/i18n/navigation";
import type { AppLocale } from "@/lib/constants";
import {
  AUTH_LAYOUT_CLIENT_NAMESPACES,
  loadNamespaceMessages,
} from "@/lib/i18n/messages";

export default async function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = (await getLocale()) as AppLocale;
  const isEn = locale === "en";
  const messages = await loadNamespaceMessages(
    locale,
    AUTH_LAYOUT_CLIENT_NAMESPACES
  );

  const benefits = isEn
    ? [
        {
          icon: CheckCircle2,
          title: "QC-Verified Business Devices",
          desc: "Every laptop and PC passes multi-point hardware inspection before handover.",
        },
        {
          icon: FileText,
          title: "Track Quotes & Orders in One Place",
          desc: "Monitor corporate rental RFQs, shipping negotiation, and invoices transparently.",
        },
        {
          icon: Truck,
          title: "Indonesia-Wide Delivery Coordination",
          desc: "Submit your destination address anywhere in Indonesia for tailored courier quotes.",
        },
        {
          icon: ShieldCheck,
          title: "Service Tickets & Warranty Portal",
          desc: "Check active warranty status and request technician support directly from your account.",
        },
      ]
    : [
        {
          icon: CheckCircle2,
          title: "Perangkat Bisnis Teruji QC",
          desc: "Setiap unit laptop dan PC melewati pengecekan menyeluruh sebelum serah terima.",
        },
        {
          icon: FileText,
          title: "Pantau Penawaran & Pesanan Terpadu",
          desc: "Kelola RFQ sewa korporat, negosiasi ongkir, dan invoice dalam satu dasbor akun.",
        },
        {
          icon: Truck,
          title: "Pengantaran Seluruh Indonesia",
          desc: "Kirim ke seluruh 38 provinsi Indonesia dengan konfirmasi ongkir transparan dari admin.",
        },
        {
          icon: ShieldCheck,
          title: "Portal Tiket Servis & Garansi",
          desc: "Cek masa garansi aktif dan pantau progres perbaikan teknisi langsung dari akun Anda.",
        },
      ];

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/90 to-sky-100/80 text-foreground">
        {/* Latar aurora biru-sky dinamis (CSS transform saja, mati di reduced-motion/lite) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div className="vcom-aurora-orb absolute -top-28 -left-24 h-96 w-96 rounded-full bg-gradient-to-br from-blue-500/25 via-sky-400/20 to-transparent blur-3xl" />
          <div className="vcom-aurora-orb-alt absolute -right-24 bottom-0 h-[28rem] w-[28rem] rounded-full bg-gradient-to-tl from-sky-500/25 via-blue-400/15 to-transparent blur-3xl" />
          <div className="absolute top-1/3 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full border border-primary/10 bg-white/25" />
        </div>

        <header className="relative z-10 flex h-16 items-center justify-between border-b border-white/60 bg-white/75 px-4 backdrop-blur-md supports-[not(backdrop-filter:blur(0))]:bg-white sm:px-8">
          <Link
            href="/"
            aria-label="Via Computama"
            className="inline-flex items-center rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Image
              src="/brand/logo-wordmark.png"
              alt="Via Computama"
              width={1200}
              height={179}
              priority
              className="h-7 w-auto object-contain sm:h-8"
            />
          </Link>
          <Link
            href="/"
            className="text-xs font-semibold text-slate-700 hover:text-primary sm:text-sm"
          >
            {isEn ? "Back to Home" : "Kembali ke Beranda"}
          </Link>
        </header>

        <main className="vcom-container relative z-10 flex flex-1 items-center py-10 lg:py-14">
          <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12">
            {/* Panel Kiri (Desktop): Manfaat Layanan */}
            <aside className="hidden space-y-6 lg:col-span-6 lg:block xl:col-span-7">
              <div className="space-y-3">
                <p className="vcom-eyebrow">
                  {isEn ? "Your Trusted IT Partner" : "Mitra IT Terpercaya Anda"}
                </p>
                <h2 className="vcom-h2 font-bold text-slate-900">
                  {isEn
                    ? "Corporate Laptop Rental, Sales & IT Support"
                    : "Sewa, Jual & Dukungan Perangkat IT Korporat"}
                </h2>
                <p className="max-w-lg text-base leading-relaxed text-slate-700">
                  {isEn
                    ? "Manage your quotes, nationwide shipping approvals, orders, and warranty records securely with Via Computama."
                    : "Kelola permintaan penawaran, persetujuan ongkir seluruh Indonesia, pesanan, dan garansi perangkat secara aman bersama Via Computama."}
                </p>
              </div>

              <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {benefits.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.title}
                      className="rounded-2xl border border-white/70 bg-white/75 p-4 shadow-xs backdrop-blur-md supports-[not(backdrop-filter:blur(0))]:bg-white"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-900">
                            {item.title}
                          </p>
                          <p className="text-xs leading-relaxed text-slate-600">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </aside>

            {/* Panel Kanan: Kartu Kaca Formulir */}
            <div className="flex justify-center lg:col-span-6 lg:justify-end xl:col-span-5">
              {children}
            </div>
          </div>
        </main>
      </div>
    </NextIntlClientProvider>
  );
}
