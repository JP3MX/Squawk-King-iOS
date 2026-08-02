import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  plan: string;
  role?: string;
  accessStatus?: string;
  createdAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, name: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ message: string; devResetToken?: string; devNote?: string }>;
  resetPassword: (email: string, token: string, password: string) => Promise<string>;
  logout: () => Promise<void>;
  error: string | null;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [, navigate] = useLocation();

  // Restore session on mount
  useEffect(() => {
    apiRequest("GET", "/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data.user) setUser(data.user);
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    setError(null);
    const res = await apiRequest("POST", "/api/auth/login", {
      email: email.trim().toLowerCase(),
      password,
    });
    const data = await res.json();
    setUser(data.user);
  };

  const register = async (email: string, name: string, password: string) => {
    setError(null);
    const res = await apiRequest("POST", "/api/auth/register", {
      email: email.trim().toLowerCase(),
      name: name.trim(),
      password,
    });
    const data = await res.json();
    setUser(data.user);
  };

  const requestPasswordReset = async (email: string) => {
    setError(null);
    const res = await apiRequest("POST", "/api/auth/forgot-password", {
      email: email.trim().toLowerCase(),
    });
    return res.json();
  };

  const resetPassword = async (email: string, token: string, password: string) => {
    setError(null);
    const res = await apiRequest("POST", "/api/auth/reset-password", {
      email: email.trim().toLowerCase(),
      token: token.trim(),
      password,
    });
    const data = await res.json();
    return data.message as string;
  };

  const logout = async () => {
    await apiRequest("POST", "/api/auth/logout", {});
    setUser(null);
    navigate("/");
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, requestPasswordReset, resetPassword, logout, error, clearError: () => setError(null) }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
