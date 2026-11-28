import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../lib/api';
import { BRAND_NAME } from '../lib/constants';
import { formatMoney, setDisplayTimeZone } from '../lib/format';

const StoreContext = createContext(null);

/**
 * Store settings from GET /api/store/config, loaded once. Display only:
 * every price, fee and tax is computed by the server.
 */
export function StoreProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    setError(false);
    api.get('/store/config')
      .then((res) => {
        setDisplayTimeZone(res.data.data.timezone);
        setConfig(res.data.data);
      })
      .catch(() => setError(true));
  }, []);

  useEffect(load, [load]);

  const value = useMemo(() => ({
    config,
    error,
    reload: load,
    storeName: config?.name || BRAND_NAME,
    money: (amount) => formatMoney(amount, config?.currency, config?.locale),
  }), [config, error, load]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useStore = () => useContext(StoreContext);
