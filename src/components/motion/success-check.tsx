import { cn } from "@/lib/utils";

type SuccessCheckProps = {
  className?: string;
  size?: number;
};

/**
 * Ikon centang SVG dengan animasi garis stroke untuk konfirmasi sukses formulir.
 */
export function SuccessCheck({ className, size = 48 }: SuccessCheckProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex items-center justify-center rounded-full bg-emerald-100 text-emerald-700",
        className
      )}
      style={{ width: size, height: size }}
    >
      <svg
        width={Math.round(size * 0.56)}
        height={Math.round(size * 0.56)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path className="vcom-check-path" d="M5 13l4 4L19 7" />
      </svg>
    </span>
  );
}
