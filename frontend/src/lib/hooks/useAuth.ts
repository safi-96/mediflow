"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { RegisterInput } from "@/types";
import { qk } from "./keys";
import { useApiMutation } from "./useMutationWithInvalidation";

/** Current session user (null when logged out). */
export function useCurrentUser() {
  return useQuery({ queryKey: qk.me, queryFn: () => api.auth.me(), staleTime: Infinity });
}

/** Session changes affect every query, so clear the whole cache afterwards. */
function useSessionMutation<TVars>(fn: (v: TVars) => Promise<unknown>) {
  const qc = useQueryClient();
  const m = useApiMutation(fn, [qk.me]);
  return {
    ...m,
    mutateAsync: async (v: TVars) => {
      const r = await m.mutateAsync(v);
      await qc.invalidateQueries();
      return r;
    },
  };
}

export const useLogin = () =>
  useSessionMutation((v: { email: string; password: string }) => api.auth.login(v));
export const useRegister = () => useSessionMutation((v: RegisterInput) => api.auth.register(v));
export const useLogout = () => useSessionMutation(() => api.auth.logout());
