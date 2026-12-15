import type { AppLocale } from "@/lib/constants";

export type OperatingHoursSchedule = {
  /** ISO weekday numbers: 1 = Senin/Monday .. 7 = Minggu/Sunday */
  days: number[];
  /** Format 24-jam HH:MM, mis. "08:30" */
  open: string;
  /** Format 24-jam HH:MM, mis. "17:30" */
  close: string;
  /** IANA timezone, mis. "Asia/Jakarta" */
  timezone: string;
  /** Catatan opsional (netral/singkat) */
  note?: string;
};

export const DEFAULT_OPERATING_HOURS: OperatingHoursSchedule = {
  days: [1, 2, 3, 4, 5],
  open: "08:30",
  close: "17:30",
  timezone: "Asia/Jakarta",
};

export const DEFAULT_DELIVERY_OPERATING_HOURS: OperatingHoursSchedule = {
  days: [1, 2, 3, 4, 5, 6],
  open: "09:00",
  close: "18:00",
  timezone: "Asia/Jakarta",
};

export const DEFAULT_DROPOFF_OPERATING_HOURS: OperatingHoursSchedule = {
  days: [1, 2, 3, 4, 5, 6],
  open: "09:00",
  close: "17:30",
  timezone: "Asia/Jakarta",
};

const DAY_NAMES: Record<AppLocale, Record<number, string>> = {
  id: {
    1: "Senin",
    2: "Selasa",
    3: "Rabu",
    4: "Kamis",
    5: "Jumat",
    6: "Sabtu",
    7: "Minggu",
  },
  en: {
    1: "Monday",
    2: "Tuesday",
    3: "Wednesday",
    4: "Thursday",
    5: "Friday",
    6: "Saturday",
    7: "Sunday",
  },
};

const SCHEMA_DAY_CODES: Record<number, string> = {
  1: "Mo",
  2: "Tu",
  3: "We",
  4: "Th",
  5: "Fr",
  6: "Sa",
  7: "Su",
};

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function getTimezoneShortLabel(timezone: string): string {
  switch (timezone) {
    case "Asia/Jakarta":
    case "Asia/Pontianak":
      return "WIB";
    case "Asia/Makassar":
      return "WITA";
    case "Asia/Jayapura":
      return "WIT";
    default:
      return timezone;
  }
}

function groupConsecutiveDays(days: number[]): Array<[number, number]> {
  const unique = Array.from(
    new Set(days.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))
  ).sort((a, b) => a - b);

  if (unique.length === 0) return [];

  const ranges: Array<[number, number]> = [];
  let start = unique[0]!;
  let prev = unique[0]!;

  for (let i = 1; i < unique.length; i++) {
    const cur = unique[i]!;
    if (cur === prev + 1) {
      prev = cur;
    } else {
      ranges.push([start, prev]);
      start = cur;
      prev = cur;
    }
  }
  ranges.push([start, prev]);
  return ranges;
}

export function normalizeOperatingHours(
  raw: unknown,
  fallback: OperatingHoursSchedule = DEFAULT_OPERATING_HOURS
): OperatingHoursSchedule {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...fallback, days: [...fallback.days] };
  }
  const obj = raw as Record<string, unknown>;
  const rawDays = Array.isArray(obj.days)
    ? Array.from(
        new Set(
          obj.days
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
        )
      ).sort((a, b) => a - b)
    : [];
  const open = typeof obj.open === "string" ? obj.open.trim() : "";
  const close = typeof obj.close === "string" ? obj.close.trim() : "";
  const timezone =
    typeof obj.timezone === "string" && obj.timezone.trim().length > 0
      ? obj.timezone.trim()
      : fallback.timezone;
  const note =
    typeof obj.note === "string" && obj.note.trim().length > 0
      ? obj.note.trim()
      : undefined;

  if (rawDays.length === 0 || !TIME_RE.test(open) || !TIME_RE.test(close)) {
    return { ...fallback, days: [...fallback.days] };
  }

  return {
    days: rawDays,
    open,
    close,
    timezone,
    ...(note ? { note } : {}),
  };
}

/**
 * Memformat jadwal jam operasional sesuai bahasa:
 * - id: "Senin - Jumat, 08.30 - 17.30 WIB"
 * - en: "Monday - Friday, 08:30 - 17:30 WIB"
 */
export function formatOperatingHours(
  schedule: OperatingHoursSchedule,
  locale: AppLocale
): string {
  const normalized = normalizeOperatingHours(schedule);
  const ranges = groupConsecutiveDays(normalized.days);
  const names = DAY_NAMES[locale] ?? DAY_NAMES.id;

  const dayText = ranges
    .map(([start, end]) =>
      start === end ? names[start]! : `${names[start]!} - ${names[end]!}`
    )
    .join(", ");

  const formatTime = (hhmm: string) =>
    locale === "id" ? hhmm.replace(":", ".") : hhmm;

  const tz = getTimezoneShortLabel(normalized.timezone);
  const base = `${dayText}, ${formatTime(normalized.open)} - ${formatTime(normalized.close)} ${tz}`;
  return normalized.note ? `${base} (${normalized.note})` : base;
}

/**
 * Memformat jadwal untuk properti JSON-LD `openingHours` (Schema.org),
 * mis. "Mo-Fr 08:30-17:30".
 */
export function formatOpeningHoursSchema(
  schedule: OperatingHoursSchedule
): string[] {
  const normalized = normalizeOperatingHours(schedule);
  const ranges = groupConsecutiveDays(normalized.days);
  return ranges.map(([start, end]) => {
    const dayPart =
      start === end
        ? SCHEMA_DAY_CODES[start]!
        : `${SCHEMA_DAY_CODES[start]!}-${SCHEMA_DAY_CODES[end]!}`;
    return `${dayPart} ${normalized.open}-${normalized.close}`;
  });
}

const ID_DAY_REGEX = /\b(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu)\b/gi;
const EN_DAY_REGEX =
  /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/gi;

/**
 * Pemeriksa umum kebocoran bahasa (nama hari) pada teks dinamis dari pengaturan.
 * Mengembalikan daftar kata hari yang bocor (kosong = bersih).
 */
export function detectLocaleLeakage(
  text: string,
  expectedLocale: AppLocale
): string[] {
  if (!text) return [];
  const regex = expectedLocale === "en" ? ID_DAY_REGEX : EN_DAY_REGEX;
  const matches = text.match(regex);
  return matches ? Array.from(new Set(matches)) : [];
}
