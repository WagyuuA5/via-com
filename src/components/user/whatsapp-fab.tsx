"use client";

import { WhatsAppContactButton } from "./whatsapp-contact-button";

export function WhatsAppFab() {
  return <WhatsAppContactButton variant="fab" context={{ type: "general" }} />;
}
