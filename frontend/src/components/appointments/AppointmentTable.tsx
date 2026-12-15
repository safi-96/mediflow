"use client";

import { LogIn } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/components/common/ErrorState";
import { GradientAvatar } from "@/components/ui-extras";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  availableActions,
  formatApptDay,
  formatApptRange,
  isToday,
  providerName,
} from "@/lib/appointments/format";
import { useAuth } from "@/lib/auth";
import { useSetAppointmentStatus } from "@/lib/hooks";
import { patientFullName, patientInitials } from "@/lib/patients/format";
import { cn } from "@/lib/utils";
import type { Appointment, Patient, Provider } from "@/types";
import { AppointmentStatusBadge } from "./AppointmentStatusBadge";

/** Sortable-by-time table of appointments; click a row (or "Open") for the drawer. */
export function AppointmentTable({
  appointments,
  patientById,
  providerById,
  showProvider,
  onOpen,
}: {
  appointments: Appointment[];
  patientById: Map<string, Patient>;
  providerById: Map<string, Provider>;
  showProvider?: boolean;
  onOpen: (a: Appointment) => void;
}) {
  const { user } = useAuth();
  const setStatus = useSetAppointmentStatus();

  async function checkIn(a: Appointment) {
    try {
      await setStatus.mutateAsync({ id: a.id, status: "checked_in" });
      toast.success("Patient checked in");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>When</TableHead>
          <TableHead>Patient</TableHead>
          {showProvider && <TableHead className="hidden md:table-cell">Provider</TableHead>}
          <TableHead className="hidden lg:table-cell">Reason</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {appointments.map((a) => {
          const p = patientById.get(a.patientId);
          const name = p ? patientFullName(p) : "Patient";
          const canCheckIn = availableActions(user?.role, a, {
            providerId: user?.providerId,
          }).includes("check_in");
          return (
            <TableRow
              key={a.id}
              className="cursor-pointer"
              onClick={() => onOpen(a)}
              data-testid="appointment-row"
            >
              <TableCell className="whitespace-nowrap">
                <p className={cn("font-medium", isToday(a.start) && "text-primary")}>
                  {isToday(a.start) ? "Today" : formatApptDay(a.start)}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">{formatApptRange(a)}</p>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2.5">
                  <GradientAvatar
                    name={name}
                    initials={p ? patientInitials(p) : "?"}
                    size="sm"
                    className="hidden sm:inline-flex"
                  />
                  <span className="font-medium">{name}</span>
                </div>
              </TableCell>
              {showProvider && (
                <TableCell className="hidden md:table-cell">
                  <p>{providerName(providerById.get(a.providerId))}</p>
                  <p className="text-xs text-muted-foreground">
                    {providerById.get(a.providerId)?.specialty}
                  </p>
                </TableCell>
              )}
              <TableCell className="hidden max-w-56 truncate text-muted-foreground lg:table-cell">
                {a.reason || "—"}
              </TableCell>
              <TableCell>
                <AppointmentStatusBadge status={a.status} />
              </TableCell>
              <TableCell className="text-right whitespace-nowrap">
                {canCheckIn && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mr-1.5"
                    disabled={setStatus.isPending}
                    onClick={(e) => {
                      e.stopPropagation();
                      void checkIn(a);
                    }}
                  >
                    <LogIn aria-hidden />
                    Check in
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen(a);
                  }}
                >
                  Open<span className="sr-only"> appointment for {name}</span>
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
