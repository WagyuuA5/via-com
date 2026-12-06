import { getCurrentUserProfile } from "@/features/auth/queries";
import { CartProvider } from "@/features/cart/components/cart-provider";
import { UserBottomNav } from "@/components/user/user-bottom-nav";
import { UserFooter } from "@/components/user/user-footer";
import { UserHeader } from "@/components/user/user-header";
import { WhatsAppFab } from "@/components/user/whatsapp-fab";

export default async function UserLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { user } = await getCurrentUserProfile();
  const isAuthenticated = Boolean(user);

  return (
    <CartProvider>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <UserHeader isAuthenticated={isAuthenticated} />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <UserFooter />
        <UserBottomNav isAuthenticated={isAuthenticated} />
        <WhatsAppFab />
      </div>
    </CartProvider>
  );
}
