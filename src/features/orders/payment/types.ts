export type PaymentInstructions = {
  providerId: string;
  methodLabel: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  amountToPay: number;
  uniqueCode: number | null;
  expiresAt: string | null;
};

export interface PaymentProvider {
  readonly id: string;
  readonly requiresManualProof: boolean;
  getInstructions(input: {
    total: number;
    paymentCode: number | null;
    expiresAt: string | null;
  }): PaymentInstructions;
}
