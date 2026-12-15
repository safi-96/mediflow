"use client";

import { useQuery } from "@tanstack/react-query";
import { api, type AppointmentFilter } from "@/lib/api";
import type { AppointmentCreate, AppointmentStatus } from "@/types";
import { qk } from "./keys";
import { useApiMutation } from "./useMutationWithInvalidation";

export function useAppointments(filter?: AppointmentFilter) {
  return useQuery({
    queryKey: qk.appointments.list(filter),
    queryFn: () => api.appointments.list(filter),
  });
}

export function useAppointment(id: string | undefined) {
  return useQuery({
    queryKey: qk.appointments.detail(id ?? ""),
    queryFn: () => api.appointments.get(id!),
    enabled: !!id,
  });
}

/** Slots for a provider on a local date (YYYY-MM-DD). */
export function useSlots(providerId: string | undefined, date: string | undefined) {
  return useQuery({
    queryKey: qk.appointments.slots(providerId ?? "", date ?? ""),
    queryFn: () => api.appointments.getSlots(providerId!, date!),
    enabled: !!providerId && !!date,
  });
}

export const useCreateAppointment = () =>
  useApiMutation(
    (input: AppointmentCreate) => api.appointments.create(input),
    [qk.appointments.all],
  );

export const useRescheduleAppointment = () =>
  useApiMutation(
    (v: { id: string; start: string; end: string }) =>
      api.appointments.reschedule(v.id, { start: v.start, end: v.end }),
    [qk.appointments.all],
  );

export const useSetAppointmentStatus = () =>
  useApiMutation(
    (v: { id: string; status: AppointmentStatus; reason?: string }) =>
      api.appointments.setStatus(v.id, v.status, v.reason),
    [qk.appointments.all, qk.encounters.all],
  );
