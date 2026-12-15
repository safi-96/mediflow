"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AuditQuery, UserQuery } from "@/lib/api";
import type {
  FacilityCreate,
  InsurancePolicyCreate,
  ProviderUpdate,
  Role,
  UserCreate,
} from "@/types";
import { qk } from "./keys";
import { useApiMutation } from "./useMutationWithInvalidation";

// ------------------------------------------------------------ audit + notifications
export function useAuditLogs(query?: AuditQuery) {
  return useQuery({ queryKey: qk.audit.list(query), queryFn: () => api.audit.list(query) });
}
export function useNotifications() {
  return useQuery({ queryKey: qk.notifications.all, queryFn: () => api.notifications.list() });
}
export const useMarkNotificationRead = () =>
  useApiMutation((id: string) => api.notifications.markRead(id), [qk.notifications.all]);
export const useMarkAllNotificationsRead = () =>
  useApiMutation(() => api.notifications.markAllRead(), [qk.notifications.all]);

// ------------------------------------------------------------ users / providers / facilities
export function useUsers(query?: UserQuery) {
  return useQuery({ queryKey: qk.users.list(query), queryFn: () => api.users.list(query) });
}
export const useCreateUser = () =>
  useApiMutation((i: UserCreate) => api.users.create(i), [qk.users.all]);
export const useUpdateUser = () =>
  useApiMutation(
    (v: { id: string; patch: { displayName?: string; email?: string; role?: Role } }) =>
      api.users.update(v.id, v.patch),
    [qk.users.all],
  );
export const useSetUserStatus = () =>
  useApiMutation(
    (v: { id: string; status: "active" | "inactive" }) => api.users.setStatus(v.id, v.status),
    [qk.users.all],
  );

export function useProviders() {
  return useQuery({ queryKey: qk.providers.all, queryFn: () => api.providers.list() });
}
export function useProvider(id: string | undefined) {
  return useQuery({
    queryKey: qk.providers.detail(id ?? ""),
    queryFn: () => api.providers.get(id!),
    enabled: !!id,
  });
}
export const useUpdateProvider = () =>
  useApiMutation(
    (v: { id: string; patch: ProviderUpdate }) => api.providers.update(v.id, v.patch),
    [qk.providers.all],
  );

export function useFacilities() {
  return useQuery({ queryKey: qk.facilities.all, queryFn: () => api.facilities.list() });
}
export const useCreateFacility = () =>
  useApiMutation((i: FacilityCreate) => api.facilities.create(i), [qk.facilities.all]);

// ------------------------------------------------------------ insurance + eligibility
export function useInsurancePolicies(patientId: string | undefined) {
  return useQuery({
    queryKey: qk.insurance.list(patientId ?? ""),
    queryFn: () => api.insurance.list(patientId!),
    enabled: !!patientId,
  });
}
export const useCreateInsurancePolicy = () =>
  useApiMutation((i: InsurancePolicyCreate) => api.insurance.create(i), [qk.insurance.all]);
export const useUpdateInsurancePolicy = () =>
  useApiMutation(
    (v: { id: string; patch: Partial<InsurancePolicyCreate> }) =>
      api.insurance.update(v.id, v.patch),
    [qk.insurance.all],
  );
export function useEligibilityHistory(filter?: { policyId?: string; patientId?: string }) {
  return useQuery({
    queryKey: qk.eligibility.history(filter),
    queryFn: () => api.eligibility.history(filter),
  });
}
export const useCheckEligibility = () =>
  useApiMutation(
    (policyId: string) => api.eligibility.check(policyId),
    [qk.eligibility.all, qk.insurance.all],
  );
