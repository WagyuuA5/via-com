import { describe, expect, it } from "vitest";
import {
  MAX_QTY_PER_ITEM,
  MAX_TOTAL_CART_UNITS,
  cartReducer,
  getTotalCartUnits,
  parseStoredCart,
} from "../reducer";

const ID_1 = "11111111-1111-4111-8111-111111111111";
const ID_2 = "22222222-2222-4222-8222-222222222222";
const ID_3 = "33333333-3333-4333-8333-333333333333";

describe("cartReducer", () => {
  it("menambah item dan membatasi maks 10 per produk & 20 total unit", () => {
    let state = cartReducer([], { type: "ADD_ITEM", productId: ID_1, qty: 15 });
    expect(state).toEqual([{ productId: ID_1, qty: MAX_QTY_PER_ITEM }]);

    state = cartReducer(state, { type: "ADD_ITEM", productId: ID_2, qty: 10 });
    expect(getTotalCartUnits(state)).toBe(MAX_TOTAL_CART_UNITS);

    // Tambah produk ke-3 saat total sudah 20 tidak mengubah keranjang
    const capped = cartReducer(state, {
      type: "ADD_ITEM",
      productId: ID_3,
      qty: 1,
    });
    expect(capped).toEqual(state);
  });

  it("memperbarui jumlah, menghapus item saat qty <= 0, dan mengosongkan keranjang", () => {
    let state = cartReducer([], { type: "ADD_ITEM", productId: ID_1, qty: 2 });
    state = cartReducer(state, {
      type: "UPDATE_QTY",
      productId: ID_1,
      qty: 4,
    });
    expect(state[0]?.qty).toBe(4);

    state = cartReducer(state, {
      type: "UPDATE_QTY",
      productId: ID_1,
      qty: 0,
    });
    expect(state).toEqual([]);

    state = cartReducer(
      [{ productId: ID_1, qty: 2 }],
      { type: "CLEAR_CART" }
    );
    expect(state).toEqual([]);
  });
});

describe("parseStoredCart", () => {
  it("tahan terhadap data rusak / JSON tidak valid / UUID tidak valid", () => {
    expect(parseStoredCart("{broken json")).toEqual([]);
    expect(parseStoredCart("null")).toEqual([]);
    expect(
      parseStoredCart(
        JSON.stringify([
          { productId: "bukan-uuid", qty: 2 },
          { productId: ID_1, qty: -5 },
          { productId: ID_2, qty: 99 },
        ])
      )
    ).toEqual([{ productId: ID_2, qty: MAX_QTY_PER_ITEM }]);
  });
});
