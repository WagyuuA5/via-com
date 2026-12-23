"use client";

import { createContext, useContext, type ReactNode } from "react";
import {
  DEFAULT_WHATSAPP_CONTACTS,
  DEFAULT_WHATSAPP_MODE,
  type WhatsAppContact,
  type WhatsAppMode,
} from "@/lib/whatsapp";

type WhatsAppContextValue = {
  contacts: WhatsAppContact[];
  mode: WhatsAppMode;
  operatingHours: string;
};

const WhatsAppContactsContext = createContext<WhatsAppContextValue>({
  contacts: [...DEFAULT_WHATSAPP_CONTACTS],
  mode: DEFAULT_WHATSAPP_MODE,
  operatingHours: "Senin – Jumat, 08.30 – 17.30 WIB",
});

export function WhatsAppContactsProvider({
  contacts,
  mode = DEFAULT_WHATSAPP_MODE,
  operatingHours,
  children,
}: {
  contacts: WhatsAppContact[];
  mode?: WhatsAppMode;
  operatingHours: string;
  children: ReactNode;
}) {
  return (
    <WhatsAppContactsContext.Provider value={{ contacts, mode, operatingHours }}>
      {children}
    </WhatsAppContactsContext.Provider>
  );
}

export function useWhatsAppContacts() {
  return useContext(WhatsAppContactsContext);
}
