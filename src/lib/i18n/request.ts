import { cookies, headers } from "next/headers";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  type AppLocale,
} from "@/lib/constants";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const headerStore = await headers();
  const area = headerStore.get("x-vcom-area");

  // Sisi admin selalu menggunakan Bahasa Indonesia di luar prefix.
  if (area === "admin") {
    return {
      locale: DEFAULT_LOCALE,
      messages: (await import("@/messages/id.json")).default,
    };
  }

  // URL adalah sumber kebenaran utama; fallback ke cookie bila diperlukan.
  const requested = await requestLocale;
  let locale: AppLocale;
  if (hasLocale(routing.locales, requested)) {
    locale = requested;
  } else {
    const cookieStore = await cookies();
    const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
    locale = hasLocale(routing.locales, cookieLocale)
      ? cookieLocale
      : DEFAULT_LOCALE;
  }

  return {
    locale,
    messages: (await import(`@/messages/${locale}.json`)).default,
  };
});
