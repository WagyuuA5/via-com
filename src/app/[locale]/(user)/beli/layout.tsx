import { ClientMessagesProvider } from "@/components/providers/client-messages-provider";

export default function BeliLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClientMessagesProvider namespaces={["catalog"]}>
      {children}
    </ClientMessagesProvider>
  );
}
