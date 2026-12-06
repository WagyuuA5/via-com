import type { CartItem } from "./types";

export const CART_STORAGE_KEY = "vcom_cart_v1";
export const MAX_QTY_PER_ITEM = 10;
export const MAX_TOTAL_CART_UNITS = 20;

export type CartAction =
  | { type: "ADD_ITEM"; productId: string; qty?: number }
  | { type: "UPDATE_QTY"; productId: string; qty: number }
  | { type: "REMOVE_ITEM"; productId: string }
  | { type: "CLEAR_CART" }
  | { type: "SET_ITEMS"; items: CartItem[] };

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getTotalCartUnits(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.qty, 0);
}

export function sanitizeCartItems(rawItems: unknown): CartItem[] {
  if (!Array.isArray(rawItems)) return [];

  const deduped = new Map<string, number>();
  let totalUnits = 0;

  for (const entry of rawItems) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const productId = typeof obj.productId === "string" ? obj.productId : "";
    const qty = typeof obj.qty === "number" ? Math.floor(obj.qty) : 0;

    if (!UUID_REGEX.test(productId) || !Number.isFinite(qty) || qty < 1) {
      continue;
    }

    const existing = deduped.get(productId) ?? 0;
    const remainingBudget = MAX_TOTAL_CART_UNITS - totalUnits;
    if (remainingBudget <= 0) break;

    const allowedAdd = Math.min(
      MAX_QTY_PER_ITEM - existing,
      qty,
      remainingBudget
    );
    if (allowedAdd <= 0) continue;

    deduped.set(productId, existing + allowedAdd);
    totalUnits += allowedAdd;
  }

  return Array.from(deduped.entries()).map(([productId, qty]) => ({
    productId,
    qty,
  }));
}

export function parseStoredCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return sanitizeCartItems(parsed);
  } catch {
    return [];
  }
}

export function cartReducer(state: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case "SET_ITEMS":
      return sanitizeCartItems(action.items);

    case "CLEAR_CART":
      return [];

    case "REMOVE_ITEM":
      return state.filter((item) => item.productId !== action.productId);

    case "ADD_ITEM": {
      const addQty = Math.max(1, Math.floor(action.qty ?? 1));
      const totalOthers = state
        .filter((item) => item.productId !== action.productId)
        .reduce((sum, item) => sum + item.qty, 0);
      const existing = state.find(
        (item) => item.productId === action.productId
      );
      const currentQty = existing?.qty ?? 0;
      const maxAllowed = Math.min(
        MAX_QTY_PER_ITEM,
        MAX_TOTAL_CART_UNITS - totalOthers
      );

      if (maxAllowed <= 0) return state;

      const nextQty = Math.min(currentQty + addQty, maxAllowed);
      if (existing) {
        return state.map((item) =>
          item.productId === action.productId ? { ...item, qty: nextQty } : item
        );
      }
      return [...state, { productId: action.productId, qty: nextQty }];
    }

    case "UPDATE_QTY": {
      const targetQty = Math.floor(action.qty);
      if (targetQty <= 0) {
        return state.filter((item) => item.productId !== action.productId);
      }

      const totalOthers = state
        .filter((item) => item.productId !== action.productId)
        .reduce((sum, item) => sum + item.qty, 0);
      const maxAllowed = Math.min(
        MAX_QTY_PER_ITEM,
        MAX_TOTAL_CART_UNITS - totalOthers
      );
      if (maxAllowed <= 0) return state;

      const clamped = Math.min(targetQty, maxAllowed);
      return state.map((item) =>
        item.productId === action.productId ? { ...item, qty: clamped } : item
      );
    }

    default:
      return state;
  }
}
