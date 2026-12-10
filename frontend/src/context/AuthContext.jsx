import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { TOKEN_STORAGE_KEY, setUnauthorizedHandler } from '../services/api';
import { getCurrentUser, loginUser } from '../services/authService';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));
  const [sessionMessage, setSessionMessage] = useState('');

  const logout = useCallback((message = '') => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    if (message) {
      setSessionMessage(message);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout('Your session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const fetchedUser = await getCurrentUser();
        if (active) {
          setUser(fetchedUser);
        }
      } catch {
        if (active) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, [token]);

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials);
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setSessionMessage('');
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage('');
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      sessionMessage,
      clearSessionMessage,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'ADMIN',
      login,
      logout,
    }),
    [user, token, loading, sessionMessage, clearSessionMessage, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
