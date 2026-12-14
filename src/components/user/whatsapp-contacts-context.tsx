"use client";

import { createContext, useContext, type ReactNode } from "react";
import {
  DEFAULT_WHATSAPP_CONTACTS,
  type WhatsAppContact,
} from "@/lib/whatsapp";

type WhatsAppContextValue = {
  contacts: WhatsAppContact[];
  operatingHours: string;
};

const WhatsAppContactsContext = createContext<WhatsAppContextValue>({
  contacts: [...DEFAULT_WHATSAPP_CONTACTS],
  operatingHours: "Senin – Jumat, 08.30 – 17.30 WIB",
});

export function WhatsAppContactsProvider({
  contacts,
  operatingHours,
  children,
}: WhatsAppContextValue & { children: ReactNode }) {
  return (
    <WhatsAppContactsContext.Provider value={{ contacts, operatingHours }}>
      {children}
    </WhatsAppContactsContext.Provider>
  );
}

export function useWhatsAppContacts() {
  return useContext(WhatsAppContactsContext);
}
