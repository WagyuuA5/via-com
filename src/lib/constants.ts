export const BRAND = {
  userName: "Via Computama",
  adminName: "Via Computama Admin",
  domain: "v-com.id",
} as const;

export const LOCALE_COOKIE_NAME = "vcom_locale";
export const DEFAULT_LOCALE = "id" as const;
export const SUPPORTED_LOCALES = ["id", "en"] as const;

export type AppLocale = (typeof SUPPORTED_LOCALES)[number];
