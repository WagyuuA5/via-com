import "@/styles/motion.css";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { MotionProvider, RouteProgress } from "@/components/motion";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { CartProvider } from "@/features/cart/components/cart-provider";
import { UserBottomNav } from "@/components/user/user-bottom-nav";
import { UserFooter } from "@/components/user/user-footer";
import { UserHeader } from "@/components/user/user-header";
import { WhatsAppFab } from "@/components/user/whatsapp-fab";
import type { AppLocale } from "@/lib/constants";
import {
  loadNamespaceMessages,
  USER_LAYOUT_CLIENT_NAMESPACES,
} from "@/lib/i18n/messages";
import { getPublicSiteSettings } from "@/lib/public-settings";

export default async function UserLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [locale, { user }, siteSettings] = await Promise.all([
    getLocale() as Promise<AppLocale>,
    getCurrentUserProfile(),
    getPublicSiteSettings(),
  ]);
  const layoutMessages = await loadNamespaceMessages(
    locale,
    USER_LAYOUT_CLIENT_NAMESPACES
  );
  const isAuthenticated = Boolean(user);

  return (
    <NextIntlClientProvider locale={locale} messages={layoutMessages}>
      <MotionProvider>
        <CartProvider>
          <RouteProgress />
          <div className="flex min-h-screen flex-col bg-background text-foreground">
            <UserHeader isAuthenticated={isAuthenticated} />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <UserFooter />
            <UserBottomNav isAuthenticated={isAuthenticated} />
            <WhatsAppFab whatsappNumber={siteSettings.whatsappNumber} />
          </div>
        </CartProvider>
      </MotionProvider>
    </NextIntlClientProvider>
  );
}
