import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

export type Role = 'super_admin' | 'admin' | 'interior_designer' | 'technician' | 'customer_support' | 'customer';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string;
  authProvider?: 'local' | 'google';
  googleLinked?: boolean;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  loginWithGoogle: (credential: string) => Promise<AuthUser>;
  updateUser: (patch: Partial<AuthUser>) => void;
  logout: () => void;
}

/** Where each kind of user lands after signing in. */
export const homeFor = (role?: string): string => {
  if (role === 'customer') return '/account';
  if (role === 'customer_support') return '/support';
  if (role === 'interior_designer' || role === 'technician') return '/projects';
  return '/dashboard';
};

const TOKEN_KEY = 'interiox_access_token';
const USER_KEY = 'interiox_user';

const readStoredUser = (): AuthUser | null => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw && localStorage.getItem(TOKEN_KEY) ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(readStoredUser);

  const persist = (payload: any): AuthUser => {
    const token = payload?.accessToken || payload?.token;
    const u = payload?.user;
    if (!token || !u) throw new Error('Invalid response from server.');
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    setUser(u);
    return u;
  };

  // On load, re-check the stored session with the server so suspended accounts and
  // role changes take effect. (An expired/invalid token is cleared by the API client.)
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api.get('/auth/me')
      .then((res) => {
        const m = res.data?.data || res.data;
        const fresh: AuthUser = { id: String(m._id || m.id), name: m.name, email: m.email, role: m.role, phone: m.phone || undefined, authProvider: m.authProvider || 'local', googleLinked: !!m.googleId };
        localStorage.setItem(USER_KEY, JSON.stringify(fresh));
        setUser(fresh);
      })
      .catch((err) => {
        // Invalid/expired token: the API client already cleared storage, so clear the in-memory session too.
        // Network errors keep the cached session.
        if (err?.response?.status === 401) setUser(null);
      });
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    return persist(res.data?.data || res.data);
  };

  const register = async (input: RegisterInput) => {
    const res = await api.post('/auth/register', input);
    return persist(res.data?.data || res.data);
  };

  const loginWithGoogle = async (credential: string) => {
    const res = await api.post('/auth/google', { credential });
    return persist(res.data?.data || res.data);
  };

  const updateUser = (patch: Partial<AuthUser>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      localStorage.setItem(USER_KEY, JSON.stringify(next));
      return next;
    });
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, login, register, loginWithGoogle, updateUser, logout }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
