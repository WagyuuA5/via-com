"use client";

export default function GlobalError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center text-slate-900">
        <p className="text-sm font-bold text-blue-600">Via Computama</p>
        <h1 className="mt-2 text-2xl font-bold">Terjadi Kendala Aplikasi</h1>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          Mohon maaf, sistem mengalami gangguan sementara. Silakan muat ulang
          halaman.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Muat Ulang
        </button>
      </body>
    </html>
  );
}
