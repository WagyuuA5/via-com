import { getTranslations } from "next-intl/server";

export default async function UserHomePage() {
  const t = await getTranslations();

  return (
    <section className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-4 py-16 sm:px-6 lg:px-8">
      <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-semibold text-primary">
        {t("userLayout.statusBadge")}
      </span>
      <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
        {t("userLayout.placeholderTitle")}
      </h1>
      <p className="text-base leading-relaxed text-muted-foreground">
        {t("userLayout.placeholderDescription")}
      </p>
    </section>
  );
}
