import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Product } from '@/lib/types';

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string | null;
  note?: string;
}

interface CartState {
  storeId: string | null;
  storeName: string | null;
  items: CartItem[];
  /** Returns false if the cart holds another store's items (caller asks to clear). */
  add: (store: { id: string; name: string }, product: Product, quantity: number, note?: string) => boolean;
  setQuantity: (productId: string, quantity: number) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      storeId: null,
      storeName: null,
      items: [],
      add: (store, product, quantity, note) => {
        const s = get();
        if (s.storeId && s.storeId !== store.id && s.items.length) return false;
        const existing = s.items.find((i) => i.productId === product.id);
        const items = existing
          ? s.items.map((i) => (i.productId === product.id ? { ...i, quantity: i.quantity + quantity, note: note || i.note } : i))
          : [...s.items, { productId: product.id, name: product.name, price: product.price, quantity, imageUrl: product.imageUrl, note }];
        set({ storeId: store.id, storeName: store.name, items });
        return true;
      },
      setQuantity: (productId, quantity) => {
        const items = get()
          .items.map((i) => (i.productId === productId ? { ...i, quantity } : i))
          .filter((i) => i.quantity > 0);
        set(items.length ? { items } : { items, storeId: null, storeName: null });
      },
      clear: () => set({ storeId: null, storeName: null, items: [] }),
    }),
    { name: 'cart', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);
export const cartSubtotal = (items: CartItem[]) => items.reduce((s, i) => s + i.price * i.quantity, 0);
