import type { AbstractIntlMessages } from "next-intl";
import type { AppLocale } from "@/lib/constants";

export const MESSAGE_NAMESPACES = [
  "common",
  "nav",
  "footer",
  "whatsapp",
  "home",
  "userLayout",
  "catalog",
  "rfq",
  "cart",
  "orders",
  "adminLayout",
  "auth",
  "delivery",
  "warranty",
  "service",
] as const;

export type MessageNamespace = (typeof MESSAGE_NAMESPACES)[number];

/** Namespace dasar yang dibutuhkan komponen klien pada layout pelanggan (Header, BottomNav, Cart, WhatsApp). */
export const USER_LAYOUT_CLIENT_NAMESPACES: readonly MessageNamespace[] = [
  "common",
  "nav",
  "whatsapp",
  "cart",
];

/** Namespace dasar yang dibutuhkan komponen klien pada layout autentikasi. */
export const AUTH_LAYOUT_CLIENT_NAMESPACES: readonly MessageNamespace[] = [
  "common",
  "nav",
  "auth",
];

/** Namespace dasar untuk panel admin (Bahasa Indonesia saja). */
export const ADMIN_CLIENT_NAMESPACES: readonly MessageNamespace[] = [
  "adminLayout",
  "common",
];

type NamespaceLoader = () => Promise<{ default: unknown }>;

const LOADERS: Record<AppLocale, Record<MessageNamespace, NamespaceLoader>> = {
  id: {
    common: () => import("@/messages/id/common.json"),
    nav: () => import("@/messages/id/nav.json"),
    footer: () => import("@/messages/id/footer.json"),
    whatsapp: () => import("@/messages/id/whatsapp.json"),
    home: () => import("@/messages/id/home.json"),
    userLayout: () => import("@/messages/id/userLayout.json"),
    catalog: () => import("@/messages/id/catalog.json"),
    rfq: () => import("@/messages/id/rfq.json"),
    cart: () => import("@/messages/id/cart.json"),
    orders: () => import("@/messages/id/orders.json"),
    adminLayout: () => import("@/messages/id/adminLayout.json"),
    auth: () => import("@/messages/id/auth.json"),
    delivery: () => import("@/messages/id/delivery.json"),
    warranty: () => import("@/messages/id/warranty.json"),
    service: () => import("@/messages/id/service.json"),
  },
  en: {
    common: () => import("@/messages/en/common.json"),
    nav: () => import("@/messages/en/nav.json"),
    footer: () => import("@/messages/en/footer.json"),
    whatsapp: () => import("@/messages/en/whatsapp.json"),
    home: () => import("@/messages/en/home.json"),
    userLayout: () => import("@/messages/en/userLayout.json"),
    catalog: () => import("@/messages/en/catalog.json"),
    rfq: () => import("@/messages/en/rfq.json"),
    cart: () => import("@/messages/en/cart.json"),
    orders: () => import("@/messages/en/orders.json"),
    adminLayout: () => import("@/messages/en/adminLayout.json"),
    auth: () => import("@/messages/en/auth.json"),
    delivery: () => import("@/messages/en/delivery.json"),
    warranty: () => import("@/messages/en/warranty.json"),
    service: () => import("@/messages/en/service.json"),
  },
};

/**
 * Memuat hanya namespace yang diminta untuk sebuah locale.
 */
export async function loadNamespaceMessages(
  locale: AppLocale,
  namespaces: readonly MessageNamespace[]
): Promise<AbstractIntlMessages> {
  const unique = Array.from(new Set(namespaces));
  const entries = await Promise.all(
    unique.map(async (ns) => {
      const mod = await LOADERS[locale][ns]();
      return [ns, mod.default] as const;
    })
  );
  return Object.fromEntries(entries) as AbstractIntlMessages;
}

/**
 * Memuat seluruh namespace untuk Server Components (next-intl getRequestConfig).
 * Tidak langsung diserialisasi ke klien; klien hanya menerima subset melalui ClientMessagesProvider.
 */
export async function loadAllMessages(
  locale: AppLocale
): Promise<AbstractIntlMessages> {
  return loadNamespaceMessages(locale, MESSAGE_NAMESPACES);
}

/**
 * Menyaring objek messages penuh menjadi hanya namespace yang dibutuhkan komponen klien.
 */
export function pickMessages(
  messages: AbstractIntlMessages,
  namespaces: readonly MessageNamespace[]
): AbstractIntlMessages {
  const picked: AbstractIntlMessages = {};
  for (const ns of namespaces) {
    const val = messages[ns];
    if (val !== undefined) {
      picked[ns] = val;
    }
  }
  return picked;
}
