import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  SUPPORTED_LOCALES,
  type AppLocale,
} from "@/lib/constants";

function isSupportedLocale(value: string | undefined): value is AppLocale {
  return SUPPORTED_LOCALES.includes(value as AppLocale);
}

export default getRequestConfig(async () => {
  const headerStore = await headers();
  const area = headerStore.get("x-vcom-area");

  // Sisi admin selalu menggunakan Bahasa Indonesia.
  if (area === "admin") {
    return {
      locale: DEFAULT_LOCALE,
      messages: (await import("@/messages/id.json")).default,
    };
  }

  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const locale: AppLocale = isSupportedLocale(cookieLocale)
    ? cookieLocale
    : DEFAULT_LOCALE;

  return {
    locale,
    messages: (await import(`@/messages/${locale}.json`)).default,
  };
});
