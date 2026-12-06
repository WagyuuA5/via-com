"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from "react";
import {
  CART_STORAGE_KEY,
  cartReducer,
  getTotalCartUnits,
  parseStoredCart,
} from "../reducer";
import type { CartItem } from "../types";

type CartContextValue = {
  items: CartItem[];
  totalUnits: number;
  hydrated: boolean;
  isMiniCartOpen: boolean;
  setMiniCartOpen: (open: boolean) => void;
  addItem: (productId: string, qty?: number) => void;
  updateQty: (productId: string, qty: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, dispatch] = useReducer(cartReducer, []);
  const [hydrated, setHydrated] = useState(false);
  const [isMiniCartOpen, setMiniCartOpen] = useState(false);

  // Muat keranjang dari localStorage saat mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      dispatch({ type: "SET_ITEMS", items: parseStoredCart(raw) });
    } catch {
      // Abaikan jika localStorage diblokir
    }
    setHydrated(true);
  }, []);

  // Simpan ke localStorage setiap perubahan setelah hydrate
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Abaikan quota/private mode error
    }
  }, [items, hydrated]);

  // Sinkronisasi antar tab melalui event storage
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== CART_STORAGE_KEY) return;
      dispatch({
        type: "SET_ITEMS",
        items: parseStoredCart(event.newValue),
      });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const addItem = useCallback((productId: string, qty = 1) => {
    dispatch({ type: "ADD_ITEM", productId, qty });
  }, []);

  const updateQty = useCallback((productId: string, qty: number) => {
    dispatch({ type: "UPDATE_QTY", productId, qty });
  }, []);

  const removeItem = useCallback((productId: string) => {
    dispatch({ type: "REMOVE_ITEM", productId });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: "CLEAR_CART" });
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalUnits: getTotalCartUnits(items),
      hydrated,
      isMiniCartOpen,
      setMiniCartOpen,
      addItem,
      updateQty,
      removeItem,
      clearCart,
    }),
    [
      items,
      hydrated,
      isMiniCartOpen,
      addItem,
      updateQty,
      removeItem,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart harus digunakan di dalam CartProvider.");
  }
  return ctx;
}
