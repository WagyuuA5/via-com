import "@/styles/motion.css";
import dynamic from "next/dynamic";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { MotionProvider } from "@/components/motion/motion-provider";
import { RouteProgress } from "@/components/motion/route-progress";
import { getCurrentUserProfile } from "@/features/auth/queries";
import { CartProvider } from "@/features/cart/components/cart-provider";
import { UserBottomNav } from "@/components/user/user-bottom-nav";
import { UserFooter } from "@/components/user/user-footer";
import { UserHeader } from "@/components/user/user-header";
import { WhatsAppContactsProvider } from "@/components/user/whatsapp-contacts-context";
import { WhatsAppContactButton } from "@/components/user/whatsapp-contact-button";
import type { AppLocale } from "@/lib/constants";
import {
  loadNamespaceMessages,
  USER_LAYOUT_CLIENT_NAMESPACES,
} from "@/lib/i18n/messages";
import { getPublicSiteSettings } from "@/lib/public-settings";
import { formatOperatingHours } from "@/lib/operating-hours";
import { getPublicSiteContent } from "@/lib/site-content";

const AnnouncementBar = dynamic(() =>
  import("@/components/user/announcement-bar").then((m) => m.AnnouncementBar)
);

export default async function UserLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = (await getLocale()) as AppLocale;
  const [{ user }, siteSettings, siteContent, layoutMessages] =
    await Promise.all([
      getCurrentUserProfile(),
      getPublicSiteSettings(),
      getPublicSiteContent(locale),
      loadNamespaceMessages(locale, USER_LAYOUT_CLIENT_NAMESPACES),
    ]);
  const isAuthenticated = Boolean(user);

  return (
    <NextIntlClientProvider locale={locale} messages={layoutMessages}>
      <MotionProvider>
        <WhatsAppContactsProvider
          contacts={siteSettings.whatsappContacts}
          mode={siteSettings.whatsappMode}
          operatingHours={formatOperatingHours(
            siteSettings.operatingHoursSchedule,
            locale
          )}
        >
          <CartProvider>
            <RouteProgress />
            <div className="flex min-h-screen flex-col bg-background text-foreground">
              {siteContent.announcementBar ? (
                <AnnouncementBar banner={siteContent.announcementBar} />
              ) : null}
              <UserHeader isAuthenticated={isAuthenticated} />
              <main id="main-content" className="min-h-screen flex-1">
                {children}
              </main>
              <UserFooter />
              <UserBottomNav isAuthenticated={isAuthenticated} />
              <WhatsAppContactButton variant="fab" context={{ type: "general" }} />
            </div>
          </CartProvider>
        </WhatsAppContactsProvider>
      </MotionProvider>
    </NextIntlClientProvider>
  );
}
