import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { CartItem, MenuItem, QrMenuContext } from '../types.ts';

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (menuItem: MenuItem) => void;
  updateQuantity: (menuItemId: number, quantity: number) => void;
  removeItem: (menuItemId: number) => void;
  clearCart: () => void;
  totalCount: number;
  subtotal: number;
  taxAmount: number;
  computeTotals: (orderType: 'delivery' | 'pickup' | 'dine_in') => {
    subtotal: number;
    taxAmount: number;
    deliveryFee: number;
    totalAmount: number;
  };
  lastOrderCode: string | null;
  setLastOrderCode: (code: string | null) => void;
  qrContext: QrMenuContext | null;
  setQrContext: (ctx: QrMenuContext | null) => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const CART_STORAGE_KEY = 'celestial_cuisine_cart_v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [isOpen, setIsOpen] = useState(false);
  const [lastOrderCode, setLastOrderCode] = useState<string | null>(null);
  const [qrContext, setQrContext] = useState<QrMenuContext | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items]);

  const addItem = (menuItem: MenuItem) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.menuItem.id === menuItem.id);
      if (existing) {
        return prev.map((i) =>
          i.menuItem.id === menuItem.id
            ? { ...i, menuItem, quantity: Math.min(50, i.quantity + 1) }
            : i
        );
      }
      return [...prev, { menuItem, quantity: 1 }];
    });
  };

  const updateQuantity = (menuItemId: number, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.menuItem.id !== menuItemId));
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.menuItem.id === menuItemId ? { ...i, quantity: Math.min(50, quantity) } : i
      )
    );
  };

  const removeItem = (menuItemId: number) => {
    setItems((prev) => prev.filter((i) => i.menuItem.id !== menuItemId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.menuItem.price * item.quantity, 0),
    [items]
  );

  const taxAmount = useMemo(() => Math.round(subtotal * 0.05), [subtotal]);

  const computeTotals = (orderType: 'delivery' | 'pickup' | 'dine_in') => {
    const deliveryFee =
      subtotal === 0 ? 0 : orderType === 'delivery' ? (subtotal >= 2500 ? 0 : 120) : 0;
    return {
      subtotal,
      taxAmount,
      deliveryFee,
      totalAmount: subtotal + taxAmount + deliveryFee,
    };
  };

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        openCart: () => setIsOpen(true),
        closeCart: () => setIsOpen(false),
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        totalCount,
        subtotal,
        taxAmount,
        computeTotals,
        lastOrderCode,
        setLastOrderCode,
        qrContext,
        setQrContext,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
