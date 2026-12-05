import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api/client';

/**
 * const { user, loading, loginWithGoogle, devLogin, logout, refreshUser, setUser } = useAuth();
 *  - user: the logged-in user object from /api/auth/me, or null
 *  - loading: true until we know whether the user is logged in
 *  - refreshUser(): re-fetch after the user changes their profile
 *  - setUser(updatedUser): update locally when an API already returned the new user
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const me = await api.get('/auth/me');
      setUser(me);
      return me;
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) console.error(err);
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const loginWithGoogle = useCallback(async (credential) => {
    const me = await api.post('/auth/google', { credential });
    setUser(me);
    return me;
  }, []);

  const devLogin = useCallback(async (email, name) => {
    const me = await api.post('/auth/dev-login', { email, name });
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
      window.google?.accounts?.id?.disableAutoSelect();
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, loginWithGoogle, devLogin, logout, refreshUser, setUser }),
    [user, loading, loginWithGoogle, devLogin, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
