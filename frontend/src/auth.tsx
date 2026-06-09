import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react";
import { api } from "./api";
import type { User } from "./types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, age?: number) => Promise<void>;
  logout: () => void;
}

const TOKEN_KEY = "auth.token";
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };

  useEffect(() => {
    const load = async () => {
      if (!localStorage.getItem(TOKEN_KEY)) {
        setLoading(false);
        return;
      }
      try {
        setUser(await api<User>("/api/me"));
      } catch {
        logout();
      } finally {
        setLoading(false);
      }
    };
    const handleLogout = () => setUser(null);
    window.addEventListener("auth:logout", handleLogout);
    void load();
    return () => window.removeEventListener("auth:logout", handleLogout);
  }, []);

  const login = async (email: string, password: string) => {
    const result = await api<{ token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    localStorage.setItem(TOKEN_KEY, result.token);
    setUser(result.user);
  };

  const register = async (name: string, email: string, password: string, age?: number) => {
    await api<User>("/api/users", {
      method: "POST",
      body: JSON.stringify({ name, email, password, age: age || undefined })
    });
    await login(email, password);
  };

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("AuthProvider is missing");
  }
  return value;
}
