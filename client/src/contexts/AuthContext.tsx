import { createContext, useContext, useState, useEffect, useRef, ReactNode, useCallback } from "react";
import type { User } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

interface AuthContextType {
  user: User | null;
  setUser: (user: User | null) => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isSubAdmin: boolean;
  isClient: boolean;
  isAgent: boolean;
  isTester: boolean;
  effectiveAdminId: string | undefined;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const SESSION_CHECK_INTERVAL = 5 * 60 * 1000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem("user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      localStorage.removeItem("user");
      return null;
    }
  });
  const sessionCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const failedChecksRef = useRef(0);
  const isMountedRef = useRef(true);

  const setUser = useCallback((u: User | null) => {
    setUserState(u);
    if (u) {
      localStorage.setItem("user", JSON.stringify(u));
    } else {
      localStorage.removeItem("user");
    }
  }, []);

  const checkSession = useCallback(async () => {
    if (!isMountedRef.current) return;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const res = await fetch("/api/auth/session", {
        credentials: "include",
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!isMountedRef.current) return;

      if (!res.ok) {
        failedChecksRef.current++;
        if (failedChecksRef.current >= 5) {
          setUser(null);
        }
        return;
      }
      const data = await res.json();
      failedChecksRef.current = 0;
      if (!data.authenticated) {
        setUser(null);
      } else if (data.role && data.role !== user?.role) {
        setUser(user ? { ...user, role: data.role } : null);
      }
    } catch {
      failedChecksRef.current++;
      if (failedChecksRef.current >= 5) {
        setUser(null);
      }
    }
  }, [user?.id, user?.role, setUser]);

  useEffect(() => {
    isMountedRef.current = true;
    if (user) {
      const timer = setTimeout(() => checkSession(), 2000);
      sessionCheckRef.current = setInterval(checkSession, SESSION_CHECK_INTERVAL);
      return () => {
        isMountedRef.current = false;
        clearTimeout(timer);
        if (sessionCheckRef.current) {
          clearInterval(sessionCheckRef.current);
          sessionCheckRef.current = null;
        }
      };
    }
    return () => {
      isMountedRef.current = false;
    };
  }, [user?.id]);

  const logout = useCallback(async () => {
    try {
      await apiRequest("POST", "/api/auth/logout");
    } catch {}
    setUser(null);
  }, [setUser]);

  const isAuthenticated = !!user;
  const isAdmin = user?.role === "admin" || user?.role === "tester";
  const isSubAdmin = user?.role === "sub_admin";
  const isClient = user?.role === "client";
  const isTester = user?.role === "tester";
  const isAgent = user?.role === "agent";
  const effectiveAdminId = isSubAdmin && user?.createdBy ? user.createdBy : user?.id;

  return (
    <AuthContext.Provider value={{ user, setUser, isAuthenticated, isAdmin, isSubAdmin, isClient, isAgent, isTester, effectiveAdminId, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
