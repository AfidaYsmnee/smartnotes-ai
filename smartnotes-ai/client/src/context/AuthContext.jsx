import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

const AuthContext = createContext(null);
const PUBLIC_USER = { id: 'shared-workspace', email: 'Ruang bersama', full_name: 'Pengguna SmartNotes' };

export function AuthProvider({ children }) {
  const [systemInfo, setSystemInfo] = useState(null);
  useEffect(() => {
    api.health().then(setSystemInfo).catch(() => {});
  }, []);

  const value = {
    user: PUBLIC_USER,
    authMode: 'public',
    loading: false,
    systemInfo,
    login: async () => PUBLIC_USER,
    register: async () => ({ user: PUBLIC_USER }),
    demoLogin: async () => PUBLIC_USER,
    logout: () => {},
    refreshProfile: () => {},
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
