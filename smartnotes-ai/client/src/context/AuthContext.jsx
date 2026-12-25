import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState('local');
  const [loading, setLoading] = useState(true);
  const [systemInfo, setSystemInfo] = useState(null);

  const loadHealth = useCallback(async () => {
    try {
      const h = await api.health();
      setSystemInfo(h);
    } catch {
      // ignore initial offline health check
    }
  }, []);

  useEffect(() => {
    loadHealth();
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((res) => {
        setUser(res.user);
        setAuthMode(res.authMode || 'local');
      })
      .catch(() => {
        setToken('');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [loadHealth]);

  const login = async (email, password) => {
    const res = await api.login({ email, password });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload) => {
    const res = await api.register(payload);
    if (res.token) {
      setToken(res.token);
      setUser(res.user);
    }
    return res;
  };

  const demoLogin = async () => {
    const res = await api.demoLogin();
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    setToken('');
    setUser(null);
  };

  const refreshProfile = (nextUser) => setUser(nextUser);

  return (
    <AuthContext.Provider
      value={{ user, authMode, loading, systemInfo, login, register, demoLogin, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
