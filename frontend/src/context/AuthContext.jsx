import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  authApi,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../lib/apiClient.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(
    async (explicitToken) => {
      const activeToken = explicitToken ?? getStoredToken();
      if (!activeToken) {
        setUser(null);
        setToken(null);
        setIsLoading(false);
        return null;
      }

      try {
        const profile = await authApi.me(activeToken);
        setUser(profile);
        setToken(activeToken);
        return profile;
      } catch {
        clearStoredToken();
        setUser(null);
        setToken(null);
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (token) {
      refreshUser(token);
    } else {
      setIsLoading(false);
    }
    // Restore session once on mount from persisted token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await authApi.login({ email, password });
    if (data?.access_token) {
      setStoredToken(data.access_token);
      setToken(data.access_token);
      const profile = data.user ?? (await authApi.me(data.access_token));
      setUser(profile);
      return profile;
    }
    throw new Error('Authentication response did not include an access token.');
  }, []);

  const register = useCallback(async ({ full_name, email, password }) => {
    const data = await authApi.register({ full_name, email, password });
    if (data?.access_token) {
      setStoredToken(data.access_token);
      setToken(data.access_token);
      setUser(data.user ?? null);
      return { authenticated: true, user: data.user ?? null };
    }
    return { authenticated: false, user: data?.user ?? null };
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isLoading,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, token, isLoading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
