"use client";

import { useMemo } from "react";
import type { Facility, Provider } from "@/types";
import { useFacilities, useProviders } from "./useAdmin";

/** Providers + facilities with id lookups, used wherever an appointment needs readable names. */
export function useDirectory() {
  const providers = useProviders();
  const facilities = useFacilities();
  const providerById = useMemo(
    () => new Map<string, Provider>((providers.data ?? []).map((p) => [p.id, p])),
    [providers.data],
  );
  const facilityById = useMemo(
    () => new Map<string, Facility>((facilities.data ?? []).map((f) => [f.id, f])),
    [facilities.data],
  );
  return {
    providers: providers.data ?? [],
    facilities: facilities.data ?? [],
    providerById,
    facilityById,
    isLoading: providers.isLoading || facilities.isLoading,
    isError: providers.isError || facilities.isError,
    error: providers.error ?? facilities.error,
    refetch: () => Promise.all([providers.refetch(), facilities.refetch()]),
  };
}
