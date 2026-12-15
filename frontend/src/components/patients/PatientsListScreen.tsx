"use client";

import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Search,
  SearchX,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { GradientAvatar, StatTile } from "@/components/ui-extras";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth";
import { useDebouncedValue, usePatientStats, usePatients } from "@/lib/hooks";
import {
  ageFromBirthDate,
  formatBirthDate,
  patientFullName,
  patientInitials,
  patientMrn,
  patientPhone,
} from "@/lib/patients/format";
import { cn } from "@/lib/utils";
import { PatientStatusSchema, type PatientStatus } from "@/types";
import { PatientStatusBadge } from "./PatientStatusBadge";
import { RegisterPatientDialog } from "./RegisterPatientDialog";

const PAGE_SIZE = 8;

const STATUS_FILTER_ITEMS = [
  { value: "all", label: "All statuses" },
  ...PatientStatusSchema.options.map((s) => ({
    value: s,
    label: s.charAt(0).toUpperCase() + s.slice(1),
  })),
];

/** `/reception/patients` and `/provider/patients`: search, filter and page through patients (reception can also register). */
export function PatientsListScreen() {
  const router = useRouter();
  const { role, can } = useAuth();
  const base = role === "provider" ? "/provider/patients" : "/reception/patients";
  const [searchInput, setSearchInput] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [status, setStatus] = useState<"all" | PatientStatus>("all");
  const [page, setPage] = useState(1);
  const search = useDebouncedValue(searchInput.trim(), 300);

  const query = usePatients({
    search: search || undefined,
    birthDate: birthDate || undefined,
    status: status === "all" ? undefined : status,
    page,
    pageSize: PAGE_SIZE,
  });
  const { data, isLoading, isError, error, refetch, isFetching, isPlaceholderData } = query;
  const stats = usePatientStats();

  const filtered = !!(searchInput.trim() || birthDate || status !== "all");
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const from = data && data.total > 0 ? (data.page - 1) * data.pageSize + 1 : 0;
  const to = data ? Math.min(data.total, data.page * data.pageSize) : 0;

  function clearFilters() {
    setSearchInput("");
    setBirthDate("");
    setStatus("all");
    setPage(1);
  }

  return (
    <>
      <PageHeader
        eyebrow={role === "provider" ? "Clinical" : "Front desk"}
        title="Patients"
        description={
          role === "provider"
            ? "Search patients and open their intake forms and documents."
            : "Search, register and update patients."
        }
        actions={can("patient.register") ? <RegisterPatientDialog /> : undefined}
      />

      <section
        aria-label="Patient overview"
        className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatTile
          index={0}
          label="Total patients"
          value={stats.data?.total}
          loading={stats.isLoading}
          icon={Users}
          tone="teal"
        />
        <StatTile
          index={1}
          label="Active"
          value={stats.data?.active}
          loading={stats.isLoading}
          icon={UserCheck}
          tone="emerald"
        />
        <StatTile
          index={2}
          label="Inactive"
          value={stats.data?.inactive}
          loading={stats.isLoading}
          icon={UserMinus}
          tone="amber"
        />
        <StatTile
          index={3}
          label="Archived"
          value={stats.data?.archived}
          loading={stats.isLoading}
          icon={Archive}
          tone="indigo"
        />
      </section>

      <Card className="gap-0 overflow-hidden py-0">
        {/* ---- filters */}
        <div className="flex flex-wrap items-end gap-3 border-b bg-white/40 p-4">
          <div className="min-w-56 flex-1">
            <label htmlFor="patient-search" className="mb-1.5 block text-xs font-medium">
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="patient-search"
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Name, phone, email or MRN"
                autoComplete="off"
                className="pl-9"
              />
            </div>
          </div>
          <div>
            <label htmlFor="patient-dob" className="mb-1.5 block text-xs font-medium">
              Date of birth
            </label>
            <Input
              id="patient-dob"
              type="date"
              value={birthDate}
              onChange={(e) => {
                setBirthDate(e.target.value);
                setPage(1);
              }}
              className="w-40"
            />
          </div>
          <div>
            <span id="patient-status-label" className="mb-1.5 block text-xs font-medium">
              Status
            </span>
            <Select
              items={STATUS_FILTER_ITEMS}
              value={status}
              onValueChange={(v) => {
                setStatus((v ?? "all") as "all" | PatientStatus);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-40" aria-labelledby="patient-status-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTER_ITEMS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {filtered && (
            <Button variant="ghost" onClick={clearFilters}>
              <X aria-hidden />
              Clear
            </Button>
          )}
        </div>

        {/* ---- results */}
        {isLoading ? (
          <div className="space-y-3 p-4" aria-busy="true" aria-label="Loading patients">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            error={error}
            title="We couldn't load patients"
            onRetry={() => refetch()}
            retrying={isFetching}
          />
        ) : data && data.total === 0 ? (
          filtered ? (
            <EmptyState
              icon={SearchX}
              title="No patients match your search"
              description="Check the spelling, try fewer words, or clear the filters."
              action={
                <Button variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Users}
              title="No patients yet"
              description={
                can("patient.register") ? "Register the first patient to get started." : undefined
              }
              action={can("patient.register") ? <RegisterPatientDialog /> : undefined}
            />
          )
        ) : data ? (
          <div className={cn("transition-opacity", isPlaceholderData && "opacity-60")}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient</TableHead>
                  <TableHead className="hidden md:table-cell">Date of birth</TableHead>
                  <TableHead className="hidden sm:table-cell">Phone</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((p) => {
                  const age = ageFromBirthDate(p.birthDate);
                  return (
                    <TableRow
                      key={p.id}
                      className="cursor-pointer"
                      onClick={() => router.push(`${base}/${p.id}`)}
                    >
                      <TableCell>
                        <Link
                          href={`${base}/${p.id}`}
                          className="flex items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          <GradientAvatar name={patientFullName(p)} initials={patientInitials(p)} />
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{patientFullName(p)}</span>
                            <span className="block text-xs text-muted-foreground">
                              {patientMrn(p)}
                            </span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {p.birthDate ? (
                          <>
                            {formatBirthDate(p.birthDate)}
                            {age !== null && (
                              <span className="text-muted-foreground"> · {age} yrs</span>
                            )}
                          </>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {patientPhone(p) ?? <span className="text-muted-foreground">-</span>}
                      </TableCell>
                      <TableCell>
                        <PatientStatusBadge status={p.status} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {/* ---- pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                Showing {from}-{to} of {data.total} patient{data.total === 1 ? "" : "s"}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  Page {data.page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous page"
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft aria-hidden />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next page"
                  disabled={data.page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight aria-hidden />
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Card>
    </>
  );
}
