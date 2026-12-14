import { ClientMessagesProvider } from "@/components/providers/client-messages-provider";

export default function AkunLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClientMessagesProvider
      namespaces={["auth", "orders", "rfq", "service", "warranty", "delivery"]}
    >
      {children}
    </ClientMessagesProvider>
  );
}
