"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type UserRole = "admin" | "volunteer" | "student";

type AuthUser = { id: string; name: string; email: string; role: UserRole };
type LoginResult = { access_token: string; role: UserRole; user: AuthUser };
type AuthContextValue = {
  token: string | null;
  role: UserRole | null;
  user: AuthUser | null;
  hydrated: boolean;
  login: (email: string, password: string) => Promise<UserRole>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const TOKEN_KEY = "college-events-token";
const USER_KEY = "college-events-user";
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function readError(response: Response): Promise<string> {
  const payload = await response.json().catch(() => null);
  return payload?.detail ?? "Something went wrong. Please try again.";
}

async function postAuth(path: string, body: Record<string, string>): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      `Can't reach the API at ${API_URL}. Start the FastAPI backend and make sure MongoDB is available, then try again.`,
    );
  }
}

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const savedToken = window.localStorage.getItem(TOKEN_KEY);
    const savedUser = window.localStorage.getItem(USER_KEY);
    if (savedToken) setToken(savedToken);
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser) as AuthUser);
      } catch {
        window.localStorage.removeItem(USER_KEY);
      }
    }
    setHydrated(true);
  }, []);

  async function login(email: string, password: string): Promise<UserRole> {
    const response = await postAuth("/api/auth/login", { email, password });
    if (!response.ok) throw new Error(await readError(response));
    const result = (await response.json()) as LoginResult;
    window.localStorage.setItem(TOKEN_KEY, result.access_token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(result.user));
    setToken(result.access_token);
    setUser(result.user);
    return result.role;
  }

  async function register(name: string, email: string, password: string) {
    const response = await postAuth("/api/auth/register", { name, email, password });
    if (!response.ok) throw new Error(await readError(response));
  }

  function logout() {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }

  const value = useMemo(
    () => ({ token, role: user?.role ?? null, user, hydrated, login, register, logout }),
    [token, user, hydrated],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
