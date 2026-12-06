import { SITE_CONFIG } from "@/lib/site-config";
import type { PaymentInstructions, PaymentProvider } from "./types";

export const manualTransferProvider: PaymentProvider = {
  id: "manual-transfer",
  requiresManualProof: true,
  getInstructions({ total, paymentCode, expiresAt }): PaymentInstructions {
    return {
      providerId: "manual-transfer",
      methodLabel: "Transfer Bank Manual",
      bankName: SITE_CONFIG.bankTransfer.bankName,
      accountNumber: SITE_CONFIG.bankTransfer.accountNumber,
      accountHolder: SITE_CONFIG.bankTransfer.accountHolder,
      amountToPay: total,
      uniqueCode: paymentCode,
      expiresAt,
    };
  },
};
