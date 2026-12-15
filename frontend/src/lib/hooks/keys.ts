/** Central query-key factory. Every key starts with its module name so a module can be invalidated as a whole. */
export const qk = {
  me: ["auth", "me"] as const,
  patients: {
    all: ["patients"] as const,
    list: (q?: unknown) => ["patients", "list", q ?? {}] as const,
    detail: (id: string) => ["patients", "detail", id] as const,
  },
  appointments: {
    all: ["appointments"] as const,
    list: (f?: unknown) => ["appointments", "list", f ?? {}] as const,
    detail: (id: string) => ["appointments", "detail", id] as const,
    slots: (providerId: string, date: string) =>
      ["appointments", "slots", providerId, date] as const,
  },
  documents: {
    all: ["documents"] as const,
    list: (patientId: string) => ["documents", "list", patientId] as const,
    detail: (id: string) => ["documents", "detail", id] as const,
  },
  intake: {
    all: ["intake"] as const,
    form: (patientId: string, appointmentId?: string) =>
      ["intake", "form", patientId, appointmentId ?? "general"] as const,
    list: (patientId: string) => ["intake", "list", patientId] as const,
  },
  ai: {
    all: ["ai"] as const,
    extraction: (documentId: string) => ["ai", "extraction", documentId] as const,
    list: (patientId: string) => ["ai", "list", patientId] as const,
  },
  encounters: {
    all: ["encounters"] as const,
    list: (f?: unknown) => ["encounters", "list", f ?? {}] as const,
    detail: (id: string) => ["encounters", "detail", id] as const,
  },
  notes: {
    all: ["notes"] as const,
    byEncounter: (id: string) => ["notes", "encounter", id] as const,
    byPatient: (id: string) => ["notes", "patient", id] as const,
    detail: (id: string) => ["notes", "detail", id] as const,
  },
  clinical: {
    all: ["clinical"] as const,
    list: (kind: "diagnoses" | "medications" | "allergies" | "vitals", patientId: string) =>
      ["clinical", kind, patientId] as const,
  },
  insurance: {
    all: ["insurance"] as const,
    list: (patientId: string) => ["insurance", "list", patientId] as const,
  },
  eligibility: {
    all: ["eligibility"] as const,
    history: (f?: unknown) => ["eligibility", "history", f ?? {}] as const,
  },
  audit: { all: ["audit"] as const, list: (q?: unknown) => ["audit", "list", q ?? {}] as const },
  notifications: { all: ["notifications"] as const },
  users: { all: ["users"] as const, list: (q?: unknown) => ["users", "list", q ?? {}] as const },
  providers: {
    all: ["providers"] as const,
    detail: (id: string) => ["providers", "detail", id] as const,
  },
  facilities: { all: ["facilities"] as const },
};
