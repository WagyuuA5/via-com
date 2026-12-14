import { ClientMessagesProvider } from "@/components/providers/client-messages-provider";

export default function ServisLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClientMessagesProvider namespaces={["service"]}>
      {children}
    </ClientMessagesProvider>
  );
}
