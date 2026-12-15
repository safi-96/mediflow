import { DB_VERSION, type Db } from "./db";
import { LOINC_VITALS, SYSTEMS } from "@/types";
import type {
  Allergy,
  Appointment,
  AppointmentStatus,
  AuditLog,
  ClinicalNote,
  Diagnosis,
  EligibilityCheck,
  Encounter,
  Facility,
  Gender,
  InsurancePolicy,
  Medication,
  Notification,
  Patient,
  Provider,
  User,
  Vital,
  WeeklySlot,
} from "@/types";

/**
 * 100% SYNTHETIC data. Names are invented, emails use @example.com, phone numbers use the
 * fictional 555-01xx range, and addresses are made up. Never put real patient data here.
 */

const ISO = (d: Date) => d.toISOString();

export function buildSeed(now: Date = new Date()): Db {
  const nowIso = ISO(now);

  /** Local date at `offset` business days from today (offset 0 = today, even on weekends). */
  const businessDay = (offset: number): Date => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let left = Math.abs(offset);
    const step = offset < 0 ? -1 : 1;
    while (left > 0) {
      d.setDate(d.getDate() + step);
      if (d.getDay() !== 0 && d.getDay() !== 6) left--;
    }
    return d;
  };
  const at = (offset: number, hhmm: string): Date => {
    const [h, m] = hhmm.split(":").map(Number);
    const d = businessDay(offset);
    d.setHours(h, m, 0, 0);
    return d;
  };
  const plusMin = (d: Date, min: number) => new Date(d.getTime() + min * 60_000);
  const dateOnly = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  // ------------------------------------------------------------ facilities
  const facilities: Facility[] = [
    {
      id: "fac_1",
      name: "MediFlow Demo Clinic – Downtown",
      address: {
        line: ["100 Example Street"],
        city: "Testville",
        state: "TX",
        postalCode: "00001",
        country: "US",
      },
      telecom: [{ system: "phone", value: "555-0100", use: "work" }],
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "fac_2",
      name: "MediFlow Demo Clinic – Riverside",
      address: {
        line: ["200 Sample Avenue"],
        city: "Testville",
        state: "TX",
        postalCode: "00002",
        country: "US",
      },
      telecom: [{ system: "phone", value: "555-0200", use: "work" }],
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  // ------------------------------------------------------------ users
  const user = (
    id: string,
    email: string,
    displayName: string,
    role: User["role"],
    extra: Partial<User> = {},
  ): User => ({
    id,
    email,
    displayName,
    role,
    status: "active",
    createdAt: nowIso,
    updatedAt: nowIso,
    ...extra,
  });

  const users: User[] = [
    user("usr_admin", "admin@example.com", "Avery Admin", "admin"),
    user("usr_reception", "reception@example.com", "Riley Reception", "receptionist"),
    user("usr_prov1", "dr.chen@example.com", "Dr. Amelia Chen", "provider", {
      providerId: "prov_1",
    }),
    user("usr_prov2", "dr.okafor@example.com", "Dr. Marcus Okafor", "provider", {
      providerId: "prov_2",
    }),
    user("usr_prov3", "dr.rossi@example.com", "Dr. Elena Rossi", "provider", {
      providerId: "prov_3",
    }),
  ];

  // ------------------------------------------------------------ providers
  const weekdays = (start: string, end: string, lunch?: [string, string]): WeeklySlot[] =>
    [1, 2, 3, 4, 5].flatMap((dayOfWeek) =>
      lunch
        ? [
            { dayOfWeek, start, end: lunch[0] },
            { dayOfWeek, start: lunch[1], end },
          ]
        : [{ dayOfWeek, start, end }],
    );

  const providers: Provider[] = [
    {
      id: "prov_1",
      userId: "usr_prov1",
      name: { given: ["Amelia"], family: "Chen", prefix: "Dr." },
      specialty: "Family Medicine",
      licenseNumber: "DEMO-LIC-0001",
      facilityId: "fac_1",
      appointmentDurationMin: 30,
      weeklyAvailability: weekdays("09:00", "17:00", ["12:00", "13:00"]),
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "prov_2",
      userId: "usr_prov2",
      name: { given: ["Marcus"], family: "Okafor", prefix: "Dr." },
      specialty: "Cardiology",
      licenseNumber: "DEMO-LIC-0002",
      facilityId: "fac_1",
      appointmentDurationMin: 30,
      weeklyAvailability: weekdays("09:00", "16:30", ["12:00", "13:00"]),
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "prov_3",
      userId: "usr_prov3",
      name: { given: ["Elena"], family: "Rossi", prefix: "Dr." },
      specialty: "Endocrinology",
      licenseNumber: "DEMO-LIC-0003",
      facilityId: "fac_2",
      appointmentDurationMin: 30,
      weeklyAvailability: weekdays("10:00", "17:00", ["13:00", "13:30"]),
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  // ------------------------------------------------------------ patients
  type P = [
    given: string,
    family: string,
    birth: string,
    gender: Gender,
    lang: string,
    city: string,
    status?: Patient["status"],
  ];
  const patientRows: P[] = [
    ["Jordan", "Ellis", "1988-04-12", "female", "English", "Testville"],
    ["Priya", "Nair", "1975-09-30", "female", "English", "Sampleton"],
    ["Marcus", "Webb", "1962-01-18", "male", "English", "Testville"],
    ["Sofia", "Alvarez", "1994-11-02", "female", "Spanish", "Demoburg"],
    ["Tomasz", "Kowalski", "1957-06-25", "male", "Polish", "Sampleton"],
    ["Aisha", "Rahman", "2001-03-09", "female", "English", "Testville"],
    ["Liam", "O'Connor", "1983-12-21", "male", "English", "Demoburg"],
    ["Mei", "Tanaka", "1970-07-14", "female", "Japanese", "Testville"],
    ["Daniel", "Okoye", "1991-02-27", "male", "English", "Sampleton"],
    ["Hannah", "Berg", "1979-10-05", "female", "German", "Demoburg"],
    ["Carlos", "Mendes", "1966-08-16", "male", "Portuguese", "Testville", "inactive"],
    ["Grace", "Whitfield", "1948-05-31", "female", "English", "Sampleton", "archived"],
  ];

  const patients: Patient[] = [];
  patientRows.forEach(([given, family, birth, gender, lang, city, status], i) => {
    const n = String(i + 1).padStart(2, "0");
    const email = `${given.toLowerCase()}.${family.toLowerCase().replace(/[^a-z]/g, "")}@example.com`;
    const id = `pat_${n}`;
    patients.push({
      id,
      userId: `usr_pat${n}`,
      identifier: [{ system: SYSTEMS.mrn, value: `MRN-${String(1000 + i + 1)}`, type: "MR" }],
      name: { given: [given], family },
      birthDate: birth,
      gender,
      preferredLanguage: lang,
      telecom: [
        { system: "phone", value: `555-01${String(i + 1).padStart(2, "0")}`, use: "mobile" },
        { system: "email", value: email, use: "home" },
      ],
      address: {
        line: [`${10 + i} Sample Lane`],
        city,
        state: "TX",
        postalCode: `0${i % 5}00${i % 9}`,
        country: "US",
      },
      emergencyContact: {
        name: `Emergency Contact ${n}`,
        relationship: "Sibling",
        phone: `555-02${String(i + 1).padStart(2, "0")}`,
      },
      status: status ?? "active",
      demographicsComplete: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    users.push(
      user(`usr_pat${n}`, email, `${given} ${family}`, "patient", {
        patientId: id,
        status: status === "inactive" || status === "archived" ? "inactive" : "active",
      }),
    );
  });

  // ------------------------------------------------------------ appointments
  type A = [
    patient: number,
    provider: number,
    day: number,
    time: string,
    status: AppointmentStatus,
    reason: string,
  ];
  const apptRows: A[] = [
    // past
    [1, 1, -14, "09:00", "completed", "Annual physical"],
    [2, 2, -12, "10:30", "completed", "Chest tightness follow-up"],
    [3, 3, -10, "14:00", "completed", "Diabetes management"],
    [4, 1, -9, "11:00", "completed", "Cough and fever"],
    [5, 2, -8, "15:30", "completed", "Hypertension review"],
    [6, 1, -7, "09:30", "completed", "Vaccination consult"],
    [7, 3, -6, "10:30", "cancelled", "Thyroid check"],
    [8, 1, -5, "13:30", "no_show", "Knee pain"],
    [9, 2, -4, "09:00", "completed", "Palpitations"],
    [10, 3, -3, "11:30", "completed", "Thyroid labs review"],
    [11, 1, -20, "16:00", "completed", "Medication refill"],
    [1, 1, -3, "10:00", "cancelled", "Follow-up"],
    // today
    [2, 1, 0, "09:30", "checked_in", "Headache for 3 days"],
    [3, 2, 0, "10:00", "booked", "Blood pressure check"],
    [4, 3, 0, "13:30", "booked", "Fatigue and weight change"],
    [5, 1, 0, "11:00", "booked", "Flu symptoms"],
    // upcoming
    [1, 1, 2, "09:00", "booked", "Follow-up visit"],
    [6, 2, 2, "11:00", "booked", "Dizziness"],
    [7, 3, 3, "10:30", "booked", "Thyroid check"],
    [8, 1, 3, "14:00", "booked", "Knee pain re-evaluation"],
    [9, 3, 4, "10:00", "booked", "Diabetes screening"],
    [10, 2, 5, "15:00", "booked", "Cardiac stress test results"],
    [2, 2, 6, "09:30", "requested", "Medication review"],
    [3, 1, 7, "11:30", "requested", "Lab results discussion"],
    [4, 2, 8, "10:00", "booked", "Echocardiogram follow-up"],
    [1, 3, 9, "14:00", "booked", "Endocrine consult"],
  ];

  const appointments: Appointment[] = apptRows.map(([p, pr, day, time, status, reason], i) => {
    const start = at(day, time);
    const prov = providers[pr - 1];
    return {
      id: `apt_${String(i + 1).padStart(2, "0")}`,
      patientId: `pat_${String(p).padStart(2, "0")}`,
      providerId: prov.id,
      facilityId: prov.facilityId,
      start: ISO(start),
      end: ISO(plusMin(start, prov.appointmentDurationMin)),
      status,
      reason,
      ...(status === "cancelled" ? { cancelReason: "Patient requested cancellation" } : {}),
      createdBy: i % 2 === 0 ? "usr_reception" : `usr_pat${String(p).padStart(2, "0")}`,
      createdAt: ISO(plusMin(start, -60 * 24 * 5)),
      updatedAt: nowIso,
    };
  });

  // ------------------------------------------------------------ encounters + clinical records
  // Completed appointments 1..5 get a full encounter. Appointment ids: apt_01 .. apt_05.
  const encounters: Encounter[] = [];
  const notes: ClinicalNote[] = [];
  const diagnoses: Diagnosis[] = [];
  const medications: Medication[] = [];
  const allergies: Allergy[] = [];
  const vitals: Vital[] = [];

  type Visit = {
    apt: number;
    dx: [code: string, display: string];
    note: [s: string, o: string, a: string, p: string];
    vitals: { hr: number; sys: number; dia: number; temp: number; wt: number; spo2: number };
  };
  const visits: Visit[] = [
    {
      apt: 1,
      dx: ["Z00.00", "Encounter for general adult medical examination without abnormal findings"],
      note: [
        "Presents for annual physical. No acute complaints. Reports regular exercise.",
        "Well-appearing. Heart and lung exam normal. BMI in normal range.",
        "Healthy adult. Routine screening up to date.",
        "Continue current lifestyle. Vitamin D supplement. Return in 12 months.",
      ],
      vitals: { hr: 68, sys: 118, dia: 76, temp: 36.7, wt: 64, spo2: 99 },
    },
    {
      apt: 2,
      dx: ["R07.89", "Other chest pain"],
      note: [
        "Intermittent chest tightness with exertion for 2 weeks, resolves with rest.",
        "BP mildly elevated. ECG: normal sinus rhythm. No murmurs.",
        "Atypical chest pain; hypertension contributing. Low suspicion for acute coronary syndrome.",
        "Start amlodipine 5 mg daily. Order stress test. Follow up in 2 weeks.",
      ],
      vitals: { hr: 82, sys: 148, dia: 92, temp: 36.8, wt: 71, spo2: 98 },
    },
    {
      apt: 3,
      dx: ["E11.9", "Type 2 diabetes mellitus without complications"],
      note: [
        "Follow-up for type 2 diabetes. Reports good adherence to metformin. Occasional fatigue.",
        "Weight stable. Foot exam normal. HbA1c 7.4%.",
        "Type 2 diabetes, fair control.",
        "Continue metformin 500 mg BID. Dietitian referral. Repeat HbA1c in 3 months.",
      ],
      vitals: { hr: 76, sys: 132, dia: 84, temp: 36.6, wt: 88, spo2: 97 },
    },
    {
      apt: 4,
      dx: ["J20.9", "Acute bronchitis, unspecified"],
      note: [
        "Productive cough and low-grade fever for 5 days.",
        "Temp 37.9 C. Scattered rhonchi, no wheeze. SpO2 96%.",
        "Acute bronchitis, likely viral vs. early bacterial.",
        "Supportive care, fluids. Short course of amoxicillin given persistent fever. Return if worsening.",
      ],
      vitals: { hr: 90, sys: 120, dia: 78, temp: 37.9, wt: 59, spo2: 96 },
    },
    {
      apt: 5,
      dx: ["I10", "Essential (primary) hypertension"],
      note: [
        "Hypertension review. Taking lisinopril as prescribed. No dizziness.",
        "BP 138/86. Heart sounds normal. No edema.",
        "Essential hypertension, near goal.",
        "Continue lisinopril 10 mg daily. Low-sodium diet. Recheck in 3 months.",
      ],
      vitals: { hr: 72, sys: 138, dia: 86, temp: 36.7, wt: 82, spo2: 98 },
    },
  ];

  visits.forEach((v, idx) => {
    const apt = appointments[v.apt - 1];
    const n = String(idx + 1).padStart(2, "0");
    const encId = `enc_${n}`;
    const providerUser = users.find((u) => u.providerId === apt.providerId)!.id;
    encounters.push({
      id: encId,
      patientId: apt.patientId,
      providerId: apt.providerId,
      appointmentId: apt.id,
      facilityId: apt.facilityId,
      status: "finished",
      class: "AMB",
      reason: apt.reason,
      start: apt.start,
      end: apt.end,
      createdAt: apt.start,
      updatedAt: apt.end,
    });
    notes.push({
      id: `note_${n}`,
      encounterId: encId,
      patientId: apt.patientId,
      authorId: providerUser,
      status: "approved",
      version: 1,
      subjective: v.note[0],
      objective: v.note[1],
      assessment: v.note[2],
      plan: v.note[3],
      aiGenerated: false,
      sources: [],
      missingInformation: [],
      missingResolved: [],
      approvedBy: providerUser,
      approvedAt: apt.end,
      createdAt: apt.start,
      updatedAt: apt.end,
    });
    diagnoses.push({
      id: `dx_${n}`,
      patientId: apt.patientId,
      encounterId: encId,
      coding: { system: SYSTEMS.icd10, code: v.dx[0], display: v.dx[1] },
      status: "active",
      recordedBy: providerUser,
      createdAt: apt.start,
      updatedAt: apt.start,
    });
    const vit = (k: keyof typeof LOINC_VITALS, value: number, i: number): Vital => ({
      id: `vit_${n}_${i}`,
      patientId: apt.patientId,
      encounterId: encId,
      coding: {
        system: SYSTEMS.loinc,
        code: LOINC_VITALS[k].code,
        display: LOINC_VITALS[k].display,
      },
      value,
      unit: LOINC_VITALS[k].unit,
      recordedAt: apt.start,
      recordedBy: providerUser,
    });
    vitals.push(
      vit("heartRate", v.vitals.hr, 1),
      vit("systolicBp", v.vitals.sys, 2),
      vit("diastolicBp", v.vitals.dia, 3),
      vit("temperature", v.vitals.temp, 4),
      vit("weight", v.vitals.wt, 5),
      vit("spo2", v.vitals.spo2, 6),
    );
  });

  const med = (
    id: string,
    patient: number,
    name: string,
    dose: string,
    frequency: string,
    status: Medication["status"],
    encounter?: string,
  ): Medication => {
    const providerUser = encounter
      ? users.find((u) => u.providerId === encounters.find((e) => e.id === encounter)!.providerId)!
          .id
      : "usr_prov1";
    return {
      id,
      patientId: `pat_${String(patient).padStart(2, "0")}`,
      ...(encounter ? { encounterId: encounter } : {}),
      name,
      dose,
      route: "oral",
      frequency,
      status,
      startDate: dateOnly(businessDay(-30)),
      ...(status === "stopped" ? { endDate: dateOnly(businessDay(-2)) } : {}),
      recordedBy: providerUser,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  };
  medications.push(
    med("med_1", 1, "Vitamin D3", "1000 IU", "once daily", "active", "enc_01"),
    med("med_2", 2, "Amlodipine", "5 mg", "once daily", "active", "enc_02"),
    med("med_3", 3, "Metformin", "500 mg", "twice daily", "active", "enc_03"),
    med("med_4", 4, "Amoxicillin", "500 mg", "three times daily", "stopped", "enc_04"),
    med("med_5", 5, "Lisinopril", "10 mg", "once daily", "active", "enc_05"),
  );

  const allergy = (
    id: string,
    patient: number,
    substance: string,
    reaction: string,
    severity: Allergy["severity"],
  ): Allergy => ({
    id,
    patientId: `pat_${String(patient).padStart(2, "0")}`,
    substance,
    reaction,
    severity,
    status: "active",
    recordedBy: "usr_prov1",
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  allergies.push(
    allergy("alg_1", 1, "Penicillin", "Skin rash", "moderate"),
    allergy("alg_2", 3, "Sulfonamide antibiotics", "Hives", "mild"),
    allergy("alg_3", 5, "Shellfish", "Anaphylaxis", "severe"),
  );

  // ------------------------------------------------------------ insurance (member id last digit drives the simulated eligibility)
  // 0-6 => active, 7-8 => inactive, 9 => unknown
  const payers = ["Acme Health", "BlueSky Mutual", "Northwind Care"];
  const insurancePolicies: InsurancePolicy[] = [];
  const memberIds = [
    "100010",
    "200021",
    "300037",
    "100049",
    "200053",
    "300069",
    "100071",
    "200089",
  ];
  memberIds.forEach((mid, i) => {
    const p = patients[i];
    const digit = Number(mid.slice(-1));
    const status = digit <= 6 ? "active" : digit <= 8 ? "inactive" : "unknown";
    insurancePolicies.push({
      id: `pol_${i + 1}`,
      patientId: p.id,
      payerName: payers[i % 3],
      memberId: `${payers[i % 3].slice(0, 3).toUpperCase()}${mid}`,
      groupNumber: `GRP-${100 + i}`,
      planType: i % 2 ? "HMO" : "PPO",
      holderName: `${p.name.given[0]} ${p.name.family}`,
      relationship: "self",
      priority: "primary",
      effectiveDate: `${now.getFullYear() - 1}-01-01`,
      coverageStatus: status,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  });
  // a secondary policy to show multiple policies
  insurancePolicies.push({
    id: "pol_9",
    patientId: "pat_01",
    payerName: "Northwind Care",
    memberId: "NOR300002",
    groupNumber: "GRP-900",
    planType: "PPO",
    holderName: "Jamie Ellis",
    relationship: "spouse",
    priority: "secondary",
    effectiveDate: `${now.getFullYear() - 1}-06-01`,
    coverageStatus: "active",
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const eligibilityChecks: EligibilityCheck[] = [
    {
      id: "elg_1",
      policyId: "pol_1",
      patientId: "pat_01",
      requestedBy: "usr_reception",
      requestedAt: ISO(at(-14, "08:30")),
      serviceDate: dateOnly(at(-14, "09:00")),
      status: "active",
      response: {
        status: "active",
        planName: "Acme Health PPO",
        copayUsd: 25,
        deductibleUsd: 1500,
        deductibleMetUsd: 400,
        coinsurancePct: 20,
        message: "Simulated payer response",
      },
      latencyMs: 1180,
      simulated: true,
    },
    {
      id: "elg_2",
      policyId: "pol_3",
      patientId: "pat_03",
      requestedBy: "usr_reception",
      requestedAt: ISO(at(-10, "13:30")),
      serviceDate: dateOnly(at(-10, "14:00")),
      status: "inactive",
      response: { status: "inactive", message: "Simulated payer response: coverage terminated" },
      latencyMs: 940,
      simulated: true,
    },
  ];

  // ------------------------------------------------------------ audit logs + notifications
  const audit = (
    n: number,
    daysAgo: number,
    userId: string,
    userName: string,
    role: AuditLog["role"],
    action: string,
    entityType: string,
    entityId: string,
    summary: string,
  ): AuditLog => ({
    id: `aud_seed_${n}`,
    timestamp: ISO(plusMin(now, -daysAgo * 24 * 60 - n)),
    userId,
    userName,
    role,
    action,
    entityType,
    entityId,
    summary,
  });
  const auditLogs: AuditLog[] = [
    audit(
      1,
      14,
      "usr_pat01",
      "Jordan Ellis",
      "patient",
      "auth.login",
      "user",
      "usr_pat01",
      "Patient logged in",
    ),
    audit(
      2,
      14,
      "usr_reception",
      "Riley Reception",
      "receptionist",
      "appointment.created",
      "appointment",
      "apt_01",
      "Appointment booked",
    ),
    audit(
      3,
      12,
      "usr_prov2",
      "Dr. Marcus Okafor",
      "provider",
      "patient.viewed",
      "patient",
      "pat_02",
      "Provider opened patient record",
    ),
    audit(
      4,
      12,
      "usr_prov2",
      "Dr. Marcus Okafor",
      "provider",
      "note.approved",
      "clinical_note",
      "note_02",
      "Clinical note approved",
    ),
    audit(
      5,
      10,
      "usr_reception",
      "Riley Reception",
      "receptionist",
      "eligibility.checked",
      "eligibility_check",
      "elg_2",
      "Eligibility check run (simulated)",
    ),
    audit(
      6,
      5,
      "usr_admin",
      "Avery Admin",
      "admin",
      "audit.viewed",
      "audit_log",
      "-",
      "Admin viewed audit log",
    ),
    audit(
      7,
      2,
      "usr_reception",
      "Riley Reception",
      "receptionist",
      "patient.updated",
      "patient",
      "pat_06",
      "Updated contact information",
    ),
    audit(
      8,
      1,
      "usr_admin",
      "Avery Admin",
      "admin",
      "user.updated",
      "user",
      "usr_pat11",
      "User deactivated",
    ),
  ];

  const notif = (
    n: number,
    userId: string,
    type: Notification["type"],
    title: string,
    message: string,
    read: boolean,
    link?: string,
  ): Notification => ({
    id: `ntf_${n}`,
    userId,
    type,
    title,
    message,
    read,
    ...(link ? { link } : {}),
    createdAt: ISO(plusMin(now, -n * 90)),
  });
  const notifications: Notification[] = [
    notif(
      1,
      "usr_pat01",
      "appointment_booked",
      "Appointment confirmed",
      "Your follow-up visit is booked.",
      false,
      "/portal/appointments",
    ),
    notif(
      2,
      "usr_pat01",
      "appointment_cancelled",
      "Appointment cancelled",
      "Your earlier follow-up was cancelled.",
      true,
      "/portal/appointments",
    ),
    notif(
      3,
      "usr_prov1",
      "appointment_booked",
      "New appointment",
      "Jordan Ellis booked a follow-up visit.",
      false,
      "/provider/appointments",
    ),
    notif(
      4,
      "usr_prov1",
      "note_ready_for_review",
      "Note ready for review",
      "An AI-generated draft is ready for review.",
      false,
    ),
    notif(5, "usr_reception", "system", "Demo data loaded", "Synthetic demo data is ready.", true),
  ];

  return {
    version: DB_VERSION,
    session: null,
    users,
    patients,
    providers,
    facilities,
    appointments,
    documents: [],
    intakes: [],
    extractions: [],
    encounters,
    notes,
    diagnoses,
    medications,
    allergies,
    vitals,
    insurancePolicies,
    eligibilityChecks,
    auditLogs,
    notifications,
  };
}
