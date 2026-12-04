import { useTranslations } from "next-intl";

type SpecListProps = {
  specs: Record<string, string>;
};

const ORDERED_KEYS = ["cpu", "ram", "storage", "display", "os", "weight"];

export function SpecList({ specs }: SpecListProps) {
  const t = useTranslations("catalog");
  const entries = Object.entries(specs);

  if (entries.length === 0) return null;

  const sorted = [...entries].sort(([a], [b]) => {
    const ia = ORDERED_KEYS.indexOf(a);
    const ib = ORDERED_KEYS.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  const knownLabels: Record<string, string> = {
    cpu: t("specLabels.cpu"),
    ram: t("specLabels.ram"),
    storage: t("specLabels.storage"),
    display: t("specLabels.display"),
    os: t("specLabels.os"),
    weight: t("specLabels.weight"),
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border">
      <dl className="divide-y divide-border text-sm">
        {sorted.map(([key, value]) => (
          <div
            key={key}
            className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4"
          >
            <dt className="font-medium text-muted-foreground">
              {knownLabels[key] ?? key.toUpperCase()}
            </dt>
            <dd className="font-medium text-foreground sm:col-span-2">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
