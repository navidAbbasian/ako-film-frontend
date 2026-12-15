"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  apiLogin,
  apiRegister,
  API_BASE,
  type PublicUser,
  type CaptchaAnswer,
} from "./api";

interface AuthState {
  user: PublicUser | null;
  loading: boolean;
  login: (email: string, password: string, captcha?: CaptchaAnswer) => Promise<void>;
  register: (
    email: string,
    displayName: string,
    password: string,
    captcha?: CaptchaAnswer,
  ) => Promise<void>;
  logout: () => void;
  /** Replace the cached user (e.g. with the PATCH /me response). */
  setUser: (user: PublicUser) => void;
  /** Re-fetch the user from /auth/me. */
  refresh: () => Promise<void>;
}

const TOKEN_KEY = "ako_token";
const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);

  // On mount, restore session from a stored token.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    const session: Promise<PublicUser | null> = token
      ? fetch(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${token}`,
      // Some proxies (e.g. the workspace gateway) drop Authorization.
      "X-Auth-Token": `${token}` },
        }).then((res) => (res.ok ? (res.json() as Promise<PublicUser>) : null))
      : Promise.resolve(null);
    session
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string, captcha?: CaptchaAnswer) => {
    const { user, accessToken } = await apiLogin(email, password, captcha);
    localStorage.setItem(TOKEN_KEY, accessToken);
    setUser(user);
  }, []);

  const register = useCallback(
    async (email: string, displayName: string, password: string, captcha?: CaptchaAnswer) => {
      const { user, accessToken } = await apiRegister(
        email,
        displayName,
        password,
        captcha,
      );
      localStorage.setItem(TOKEN_KEY, accessToken);
      setUser(user);
    },
    [],
  );

  const refresh = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return setUser(null);
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}`,
      // Some proxies (e.g. the workspace gateway) drop Authorization.
      "X-Auth-Token": `${token}` },
    }).catch(() => null);
    if (res?.ok) setUser((await res.json()) as PublicUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, setUser, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
