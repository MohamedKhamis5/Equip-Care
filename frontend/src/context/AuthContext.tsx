import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, clearStoredToken, getStoredToken, setStoredToken } from '../services/api';
import type { AuthBadges, User } from '../types';

interface AuthContextValue {
  user: User | null;
  badges: AuthBadges;
  loading: boolean;
  loginWithToken: (token: string, user: User, remember?: boolean) => void;
  refreshSession: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [badges, setBadges] = useState<AuthBadges>({ unreadNotifications: 0, repairRequestsBadge: 0 });
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api.get<{ user: User; badges: AuthBadges }>('/auth/me');
      setUser(data.user);
      setBadges(data.badges);
    } catch {
      clearStoredToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const loginWithToken = useCallback((token: string, nextUser: User, remember = true) => {
    setStoredToken(token, remember);
    setUser(nextUser);
    // Fetch fresh badges immediately after login
    api
      .get<{ user: User; badges: AuthBadges }>('/auth/me')
      .then((d) => setBadges(d.badges))
      .catch(() => {});
  }, []);

  const logout = useCallback(() => {
    clearStoredToken();
    setUser(null);
    setBadges({ unreadNotifications: 0, repairRequestsBadge: 0 });
  }, []);

  return (
    <AuthContext.Provider value={{ user, badges, loading, loginWithToken, refreshSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
