"use client";

import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { qk } from "./keys";

/**
 * Mutation helper: after success, invalidates the given module keys plus audit + notifications,
 * because every mutation can create audit events and notifications.
 */
export function useApiMutation<TVars, TData>(
  fn: (vars: TVars) => Promise<TData>,
  invalidate: QueryKey[],
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all(
        [...invalidate, qk.audit.all, qk.notifications.all].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}
