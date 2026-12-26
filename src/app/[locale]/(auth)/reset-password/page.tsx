import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { Link } from "@/lib/i18n/navigation";

export default async function ResetPasswordPage() {
  const t = await getTranslations("auth");

  return (
    <AuthCard
      title={t("resetTitle")}
      subtitle={t("resetSubtitle")}
      footer={
        <Link
          href="/login"
          className="font-semibold text-primary hover:underline"
        >
          {t("backToLogin")}
        </Link>
      }
    >
      <ResetPasswordForm />
    </AuthCard>
  );
}
