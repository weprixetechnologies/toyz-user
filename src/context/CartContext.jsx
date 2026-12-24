'use client';

import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { api, tokenStore } from '../lib/api';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';

const CartContext = createContext();

function computeOptimisticSummary(items, prevSummary) {
  const subtotal = items.reduce(
    (sum, item) =>
      sum +
      (parseFloat(item.unit_price ?? item.price ?? item.sale_price ?? item.base_price ?? 0) || 0) *
        (parseInt(item.qty ?? item.quantity ?? 1, 10) || 1),
    0
  );
  return {
    ...(prevSummary || {}),
    subtotal,
    grand_total: Math.max(
      0,
      subtotal -
        (parseFloat(prevSummary?.total_discount || 0) || 0) +
        (parseFloat(prevSummary?.shipping || 0) || 0)
    ),
  };
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(false);

  const cartRef = useRef(null);
  const pendingOpsRef = useRef(0);
  const versionRef = useRef(0);

  const commitCart = useCallback((nextCart) => {
    cartRef.current = nextCart;
    setCart(nextCart);
  }, []);

  const fetchCart = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/cart');
      if (res.success && res.data) {
        if (res.data.guest_token && typeof window !== 'undefined') {
          localStorage.setItem('guest_token', res.data.guest_token);
        }
        commitCart(res.data);
      }
    } finally {
      setLoading(false);
    }
  }, [commitCart]);

  useEffect(() => {
    // Wait for AuthContext to settle so logged-in users only fetch /cart once.
    // Skip creating an empty DB cart row for fresh guests with no tokens.
    if (authLoading) return;
    if (!user && !tokenStore.getAccess() && !tokenStore.getGuest()) {
      commitCart(null);
      return;
    }
    fetchCart();
  }, [user, authLoading, fetchCart, commitCart]);

  const addToCart = useCallback(
    async (productId, quantity = 1, variantId = null, productPreview = null) => {
      const qtyVal = parseInt(quantity, 10) || 1;
      const opVersion = ++versionRef.current;
      pendingOpsRef.current += 1;

      const prevCart = cartRef.current;
      const prevItems = Array.isArray(prevCart?.items) ? prevCart.items : [];

      // 1. Optimistic UI update — instant feedback before backend responds
      const existingIdx = prevItems.findIndex(
        (item) =>
          String(item.product_id) === String(productId) &&
          String(item.variant_id || '') === String(variantId || '')
      );

      let optimisticItems;
      if (existingIdx >= 0) {
        optimisticItems = prevItems.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                qty: (parseInt(item.qty ?? item.quantity ?? 1, 10) || 1) + qtyVal,
                quantity: (parseInt(item.qty ?? item.quantity ?? 1, 10) || 1) + qtyVal,
              }
            : item
        );
      } else {
        const previewPrice = parseFloat(productPreview?.unit_price ?? 0) || 0;
        optimisticItems = [
          ...prevItems,
          {
            id: `temp-${productId}-${variantId || 'base'}-${Date.now()}`,
            product_id: productId,
            variant_id: variantId || null,
            product_name: productPreview?.name || 'Adding item...',
            product_slug: productPreview?.slug || '',
            image: productPreview?.image || null,
            unit_price: previewPrice,
            price: previewPrice,
            qty: qtyVal,
            quantity: qtyVal,
            in_stock: true,
            _optimistic: true,
          },
        ];
      }

      commitCart({
        ...(prevCart || {}),
        items: optimisticItems,
        summary: computeOptimisticSummary(optimisticItems, prevCart?.summary),
      });

      try {
        const res = await api.post('/cart/items', {
          product_id: productId,
          qty: qtyVal,
          quantity: qtyVal,
          variant_id: variantId,
        });

        pendingOpsRef.current = Math.max(0, pendingOpsRef.current - 1);

        if (res.success && res.data) {
          if (res.data.guest_token && typeof window !== 'undefined') {
            localStorage.setItem('guest_token', res.data.guest_token);
          }
          // POST /cart/items already returns the full updated cart — no second GET needed!
          if (opVersion === versionRef.current || pendingOpsRef.current === 0) {
            commitCart(res.data);
          }
          toast.success('Item added to cart!');
        } else {
          // Backend rejected — immediately roll back UI state
          if (pendingOpsRef.current === 0 || opVersion === versionRef.current) {
            commitCart(prevCart);
          } else {
            await fetchCart();
          }
          toast.error(res.message || 'Cannot add item to cart');
        }
        return res;
      } catch (err) {
        pendingOpsRef.current = Math.max(0, pendingOpsRef.current - 1);
        commitCart(prevCart);
        toast.error(err?.message || 'Cannot add item to cart');
        return { success: false, message: err?.message || 'Network error' };
      }
    },
    [commitCart, fetchCart]
  );

  const updateQuantity = useCallback(
    async (itemId, quantity) => {
      const qtyVal = Math.max(1, parseInt(quantity, 10) || 1);
      const opVersion = ++versionRef.current;
      pendingOpsRef.current += 1;

      const prevCart = cartRef.current;
      const prevItems = Array.isArray(prevCart?.items) ? prevCart.items : [];
      const optimisticItems = prevItems.map((item) =>
        item.id === itemId ? { ...item, qty: qtyVal, quantity: qtyVal } : item
      );

      commitCart({
        ...(prevCart || {}),
        items: optimisticItems,
        summary: computeOptimisticSummary(optimisticItems, prevCart?.summary),
      });

      try {
        const res = await api.put(`/cart/items/${itemId}`, { qty: qtyVal, quantity: qtyVal });
        pendingOpsRef.current = Math.max(0, pendingOpsRef.current - 1);

        if (res.success && res.data) {
          if (opVersion === versionRef.current || pendingOpsRef.current === 0) {
            commitCart(res.data);
          }
        } else {
          commitCart(prevCart);
          toast.error(res.message || 'Cannot update quantity');
        }
        return res;
      } catch (err) {
        pendingOpsRef.current = Math.max(0, pendingOpsRef.current - 1);
        commitCart(prevCart);
        toast.error(err?.message || 'Cannot update quantity');
        return { success: false, message: err?.message || 'Network error' };
      }
    },
    [commitCart]
  );

  const removeFromCart = useCallback(
    async (itemId) => {
      const opVersion = ++versionRef.current;
      pendingOpsRef.current += 1;

      const prevCart = cartRef.current;
      const prevItems = Array.isArray(prevCart?.items) ? prevCart.items : [];
      const optimisticItems = prevItems.filter((item) => item.id !== itemId);

      commitCart({
        ...(prevCart || {}),
        items: optimisticItems,
        summary: computeOptimisticSummary(optimisticItems, prevCart?.summary),
      });

      try {
        const res = await api.delete(`/cart/items/${itemId}`);
        pendingOpsRef.current = Math.max(0, pendingOpsRef.current - 1);

        if (res.success && res.data) {
          if (opVersion === versionRef.current || pendingOpsRef.current === 0) {
            commitCart(res.data);
          }
        } else {
          commitCart(prevCart);
          toast.error(res.message || 'Cannot remove item');
        }
        return res;
      } catch (err) {
        pendingOpsRef.current = Math.max(0, pendingOpsRef.current - 1);
        commitCart(prevCart);
        toast.error(err?.message || 'Cannot remove item');
        return { success: false, message: err?.message || 'Network error' };
      }
    },
    [commitCart]
  );

  const clearCart = useCallback(async () => {
    const prevCart = cartRef.current;
    commitCart({ items: [], summary: { subtotal: 0, grand_total: 0 } });
    if (typeof window !== 'undefined') {
      localStorage.removeItem('applied_coupon_code');
    }

    try {
      const res = await api.delete('/cart');
      if (!res.success) {
        commitCart(prevCart);
        toast.error(res.message || 'Cannot clear cart');
      }
      return res;
    } catch (err) {
      commitCart(prevCart);
      toast.error(err?.message || 'Cannot clear cart');
      return { success: false, message: err?.message || 'Network error' };
    }
  }, [commitCart]);

  const itemCount = cart?.items
    ? cart.items.reduce((sum, item) => sum + (parseInt(item.qty ?? item.quantity ?? 1, 10) || 1), 0)
    : 0;

  return (
    <CartContext.Provider
      value={{
        cart,
        itemCount,
        loading,
        fetchCart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
