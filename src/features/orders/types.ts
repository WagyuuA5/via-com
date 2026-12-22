import type { Database } from "@/types/database.types";

export type OrderStatus = Database["public"]["Enums"]["order_status"];
export type PaymentStatus =
  | "unpaid"
  | "proof_submitted"
  | "paid"
  | "failed"
  | "refunded";

export type AddressRow = {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  street: string;
  district: string;
  city: string;
  province: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
  isPinOutsideJabodetabek: boolean;
  isDefault: boolean;
};

export type DeliveryZoneOption = {
  id: string;
  city: string;
  district: string;
  province: string;
  baseFee: number;
  etaDaysMin: number;
  etaDaysMax: number;
  feeConfirmed?: boolean;
};

export type ShippingQuote =
  | {
      supported: true;
      fee: number;
      etaDaysMin: number;
      etaDaysMax: number;
      zone: DeliveryZoneOption;
    }
  | {
      supported: false;
      fee: null;
      etaDaysMin: null;
      etaDaysMax: null;
      zone: null;
    };

export type OrderSummaryRow = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  shippingFee: number;
  paymentCode: number | null;
  total: number;
  expiresAt: string | null;
  itemCount: number;
  createdAt: string;
};

export type OrderItemSnapshot = {
  id: string;
  productId: string | null;
  nameSnapshot: string;
  priceSnapshot: number;
  qty: number;
};

export type OrderEventRow = {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: string;
};

export type AddressSnapshot = {
  label: string;
  recipient: string;
  phone: string;
  street: string;
  district: string;
  city: string;
  province: string;
  postal_code: string;
};

export type OrderDetailData = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotal: number;
  shippingFee: number;
  paymentCode: number | null;
  total: number;
  customerNote: string | null;
  expiresAt: string | null;
  paymentProofPath: string | null;
  paymentProofSignedUrl: string | null;
  addressSnapshot: AddressSnapshot | null;
  addressCoordinates: { latitude: number; longitude: number } | null;
  preferredDeliveryDate: string | null;
  preferredDeliveryWindow: "pagi" | "siang" | "sore" | null;
  confirmedDeliveryDate: string | null;
  confirmedDeliveryWindow: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  createdAt: string;
  items: OrderItemSnapshot[];
  events: OrderEventRow[];
};

export type OrderActionResult = {
  success: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  orderId?: string;
  orderNumber?: string;
  addressId?: string;
};
