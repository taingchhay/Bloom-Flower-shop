import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import api, { errorMessage } from '../lib/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

/**
 * Shared cart state so the navbar count updates immediately after any
 * add/remove. The server is the source of truth: every mutation returns
 * the fresh cart, which replaces local state.
 */
export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const refresh = useCallback(async (fulfillment = 'delivery') => {
    if (!isAuthenticated) {
      setCart(null);
      return null;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/cart', { params: { fulfillment } });
      setCart(res.data.data);
      return res.data.data;
    } catch (err) {
      setError(errorMessage(err, 'Could not load your cart'));
      return null;
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => { refresh(); }, [refresh]);

  const mutate = useCallback(async (request, { successMessage, quiet } = {}) => {
    try {
      const res = await request();
      setCart(res.data.data);
      if (res.data.capped) toast.info(res.data.message);
      else if (successMessage && !quiet) toast.success(successMessage);
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    }
  }, []);

  const value = useMemo(() => ({
    cart,
    loading,
    error,
    count: cart?.summary.totalQuantity || 0,
    refresh,
    add: (flowerId, quantity = 1, name) =>
      mutate(() => api.post('/cart', { flowerId, quantity }), { successMessage: name ? `${name} added to cart` : 'Added to cart' }),
    update: (flowerId, quantity) => mutate(() => api.patch(`/cart/${flowerId}`, { quantity }), { quiet: true }),
    remove: (flowerId) => mutate(() => api.delete(`/cart/${flowerId}`), { quiet: true }),
    clear: () => mutate(() => api.delete('/cart'), { successMessage: 'Cart cleared' }),
  }), [cart, loading, error, refresh, mutate]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => useContext(CartContext);
