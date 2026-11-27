import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api, { setUnauthorizedHandler } from '../lib/api';

const AuthContext = createContext(null);

/**
 * Who is signed in, from GET /api/auth/me. The session itself is an
 * httpOnly cookie the browser sends automatically; this app never sees
 * or stores the token.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const userRef = useRef(null);
  userRef.current = user;

  const loadUser = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
    } catch {
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { loadUser(); }, [loadUser]);

  // Re-check when the tab regains focus (e.g. logged out in another tab)
  useEffect(() => {
    const onFocus = () => { if (userRef.current) loadUser(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadUser]);

  // Any 401 from the API while signed in means the session ended
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (userRef.current) setSessionExpired(true);
      setUser(null);
    });
  }, []);

  /** Called with the user returned by login/register/Google sign-in. */
  const login = useCallback((nextUser) => {
    setSessionExpired(false);
    setUser(nextUser);
    return nextUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // The cookie may already be gone; the UI logs out either way
    }
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    ready,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'admin',
    user,
    sessionExpired,
    clearSessionExpired: () => setSessionExpired(false),
    login,
    logout,
  }), [ready, user, sessionExpired, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
