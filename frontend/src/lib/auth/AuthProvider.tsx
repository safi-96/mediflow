"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { api } from "@/lib/api";
import { qk } from "@/lib/hooks/keys";
import { can as canRole, type Permission } from "@/lib/rbac";
import type { RegisterInput, Role, User } from "@/types";

interface AuthContextValue {
  /** Logged-in user, or null when logged out. `undefined` is never exposed: see `isLoading`. */
  user: User | null;
  role: Role | null;
  /** True until the stored session has been read (first client render). Guards must wait for this. */
  isLoading: boolean;
  isAuthenticated: boolean;
  login(email: string, password: string): Promise<User>;
  register(input: RegisterInput): Promise<User>;
  logout(): Promise<void>;
  /** Permission check for the current role (see `lib/rbac.ts`). */
  can(permission: Permission): boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Session lives in the mock store (localStorage). The provider reads it via `api.auth.me()` and
 * keeps the React Query cache in sync on login/register/logout. In http mode the same interface
 * will be backed by a JWT.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: qk.me,
    queryFn: () => api.auth.me(),
    staleTime: Infinity,
  });
  const user = data ?? null;

  /** Drop every cached query that belongs to the previous session, then store the new user. */
  const switchSession = useCallback(
    (next: User | null) => {
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== qk.me[0] });
      qc.setQueryData(qk.me, next);
    },
    [qc],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const u = await api.auth.login({ email, password });
      switchSession(u);
      return u;
    },
    [switchSession],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const u = await api.auth.register(input);
      switchSession(u);
      return u;
    },
    [switchSession],
  );

  const logout = useCallback(async () => {
    await api.auth.logout();
    switchSession(null);
  }, [switchSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role: user?.role ?? null,
      isLoading: isPending,
      isAuthenticated: !!user,
      login,
      register,
      logout,
      can: (permission) => canRole(user?.role, permission),
    }),
    [user, isPending, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
