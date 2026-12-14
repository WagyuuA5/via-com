import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import type { AppLocale } from "@/lib/constants";
import {
  loadNamespaceMessages,
  USER_LAYOUT_CLIENT_NAMESPACES,
  type MessageNamespace,
} from "@/lib/i18n/messages";

type ClientMessagesProviderProps = {
  namespaces: readonly MessageNamespace[];
  /** Gabungkan namespace dasar layout pelanggan (default true) agar komponen klien anak tetap dapat mengakses common/nav/whatsapp/cart. */
  includeLayout?: boolean;
  children: React.ReactNode;
};

/**
 * Membungkus subtree klien dengan NextIntlClientProvider yang HANYA menyertakan
 * namespace yang dibutuhkan rute ini (mengurangi muatan serialisasi RSC -> klien).
 */
export async function ClientMessagesProvider({
  namespaces,
  includeLayout = true,
  children,
}: ClientMessagesProviderProps) {
  const locale = (await getLocale()) as AppLocale;
  const combined = includeLayout
    ? [...USER_LAYOUT_CLIENT_NAMESPACES, ...namespaces]
    : [...namespaces];
  const messages = await loadNamespaceMessages(locale, combined);

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}
