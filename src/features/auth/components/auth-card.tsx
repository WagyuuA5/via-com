import type { ReactNode } from "react";

type AuthCardProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="vcom-elev-3 w-full max-w-md rounded-2xl border border-white/80 bg-white/85 p-6 backdrop-blur-xl supports-[not(backdrop-filter:blur(0))]:bg-white sm:p-8">
      <div className="mb-6 space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-slate-600">{subtitle}</p>
      </div>

      {children}

      {footer ? (
        <div className="mt-6 border-t border-slate-200/80 pt-5 text-center text-sm text-slate-600">
          {footer}
        </div>
      ) : null}
    </div>
  );
}
