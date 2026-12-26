import { ClientMessagesProvider } from "@/components/providers/client-messages-provider";

export default function SewaLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClientMessagesProvider namespaces={["catalog"]}>
      {children}
    </ClientMessagesProvider>
  );
}
