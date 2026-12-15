import { z } from "zod";
import { GenderSchema, type Patient, type PatientCreate, type PatientUpdate } from "@/types";

/**
 * Flat, form-friendly shape of a patient's demographics, plus the mapping to/from the FHIR-like
 * `Patient` entity. One schema serves the self-service wizard, the profile editor and the
 * receptionist's "register patient" dialog.
 */

export const LANGUAGES = [
  "English",
  "Spanish",
  "French",
  "Portuguese",
  "Mandarin",
  "Arabic",
  "Hindi",
  "Urdu",
  "Other",
] as const;

export const GENDER_OPTIONS = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "other", label: "Other" },
  { value: "unknown", label: "Prefer not to say" },
] as const;

const optionalText = (max = 120) => z.string().trim().max(max, `Keep this under ${max} characters`);

const phoneField = z
  .string()
  .trim()
  .refine((v) => /^[+()\-.\s\d]+$/.test(v) && v.replace(/\D/g, "").length >= 7, {
    message: "Enter a valid phone number (at least 7 digits)",
  });

/** YYYY-MM-DD that is a real date, not in the future, and not absurdly old. */
const birthDateField = z
  .string()
  .min(1, "Enter your date of birth")
  .refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)), {
    message: "Enter a valid date",
  })
  .refine((v) => v <= todayIso(), { message: "Date of birth cannot be in the future" })
  .refine((v) => v >= "1900-01-01", { message: "Enter a date after 1900" });

export function todayIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const personalShape = {
  givenName: z.string().trim().min(1, "Enter a first name").max(60, "That name is too long"),
  familyName: z.string().trim().min(1, "Enter a last name").max(60, "That name is too long"),
  birthDate: birthDateField,
  /** "" means "not chosen yet". */
  gender: z.string().min(1, "Choose an option").pipe(GenderSchema),
  preferredLanguage: optionalText(40),
};

const contactShape = {
  phone: phoneField,
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || z.email().safeParse(v).success, {
      message: "Enter a valid email address",
    }),
  addressLine: optionalText(),
  city: optionalText(60),
  state: optionalText(40),
  postalCode: optionalText(12),
  emergencyName: optionalText(80),
  emergencyRelationship: optionalText(40),
  emergencyPhone: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^[+()\-.\s\d]+$/.test(v) && v.replace(/\D/g, "").length >= 7), {
      message: "Enter a valid phone number (at least 7 digits)",
    }),
};

export const PersonalStepSchema = z.object(personalShape);
export const ContactStepSchema = z.object(contactShape);

/** Emergency contact is optional, but if you start it you must finish it. */
function emergencyContactRule(
  v: { emergencyName: string; emergencyRelationship: string; emergencyPhone: string },
  ctx: z.RefinementCtx,
) {
  const parts = [
    ["emergencyName", v.emergencyName, "Enter the contact's name"],
    ["emergencyRelationship", v.emergencyRelationship, "Enter how they are related to you"],
    ["emergencyPhone", v.emergencyPhone, "Enter the contact's phone number"],
  ] as const;
  if (!parts.some(([, value]) => value)) return;
  for (const [path, value, message] of parts)
    if (!value) ctx.addIssue({ code: "custom", path: [path], message });
}

export const ContactStepWithRulesSchema = ContactStepSchema.superRefine(emergencyContactRule);

export const DemographicsFormSchema = z
  .object({ ...personalShape, ...contactShape })
  .superRefine(emergencyContactRule);

/** What the inputs hold (raw strings). */
export type DemographicsFormInput = z.input<typeof DemographicsFormSchema>;
/** What the schema produces after validation. */
export type DemographicsFormValues = z.output<typeof DemographicsFormSchema>;

/** Field names that belong to each wizard step (used to validate and save one step at a time). */
export const PERSONAL_FIELDS = [
  "givenName",
  "familyName",
  "birthDate",
  "gender",
  "preferredLanguage",
] as const satisfies readonly (keyof DemographicsFormInput)[];

export const CONTACT_FIELDS = [
  "phone",
  "email",
  "addressLine",
  "city",
  "state",
  "postalCode",
  "emergencyName",
  "emergencyRelationship",
  "emergencyPhone",
] as const satisfies readonly (keyof DemographicsFormInput)[];

export const EMPTY_DEMOGRAPHICS: DemographicsFormInput = {
  givenName: "",
  familyName: "",
  birthDate: "",
  gender: "",
  preferredLanguage: "",
  phone: "",
  email: "",
  addressLine: "",
  city: "",
  state: "",
  postalCode: "",
  emergencyName: "",
  emergencyRelationship: "",
  emergencyPhone: "",
};

/** Entity -> form values. A fresh self-registered patient has gender "unknown" by default, so we leave it unchosen. */
export function patientToFormValues(p?: Patient | null): DemographicsFormInput {
  if (!p) return { ...EMPTY_DEMOGRAPHICS };
  const phone = p.telecom.find((t) => t.system === "phone")?.value ?? "";
  const email = p.telecom.find((t) => t.system === "email")?.value ?? "";
  return {
    givenName: p.name.given.join(" "),
    familyName: p.name.family,
    birthDate: p.birthDate ?? "",
    gender: !p.demographicsComplete && p.gender === "unknown" ? "" : p.gender,
    preferredLanguage: p.preferredLanguage ?? "",
    phone,
    email,
    addressLine: p.address?.line.join(", ") ?? "",
    city: p.address?.city ?? "",
    state: p.address?.state ?? "",
    postalCode: p.address?.postalCode ?? "",
    emergencyName: p.emergencyContact?.name ?? "",
    emergencyRelationship: p.emergencyContact?.relationship ?? "",
    emergencyPhone: p.emergencyContact?.phone ?? "",
  };
}

type Values = Partial<DemographicsFormInput>;

const has = (v: Values, keys: readonly string[]) => keys.some((k) => k in v);

/**
 * Form values -> a patch for `api.patients.update`. Only sections present in `values` are written,
 * so saving the "personal" step never touches the contact data (and vice versa).
 * `current` is used to keep fields the form does not show (other telecom entries, country, ...).
 */
export function formValuesToPatch(values: Values, current?: Patient | null): PatientUpdate {
  const patch: PatientUpdate = {};

  if (has(values, PERSONAL_FIELDS)) {
    const given = (values.givenName ?? "").trim().split(/\s+/).filter(Boolean);
    patch.name = {
      ...(current?.name ?? {}),
      given: given.length ? given : (current?.name.given ?? []),
      family: (values.familyName ?? "").trim(),
    };
    if (values.birthDate) patch.birthDate = values.birthDate;
    if (values.gender) patch.gender = GenderSchema.parse(values.gender);
    patch.preferredLanguage = (values.preferredLanguage ?? "").trim() || undefined;
  }

  if (has(values, CONTACT_FIELDS)) {
    const phone = (values.phone ?? "").trim();
    const email = (values.email ?? "").trim();
    const existing = current?.telecom ?? [];
    const telecom = existing.filter((t) => t.system !== "phone" && t.system !== "email");
    if (phone)
      telecom.unshift({
        system: "phone",
        value: phone,
        use: existing.find((t) => t.system === "phone")?.use ?? "mobile",
      });
    if (email)
      telecom.push({
        system: "email",
        value: email,
        use: existing.find((t) => t.system === "email")?.use ?? "home",
      });
    patch.telecom = telecom;

    const line = (values.addressLine ?? "").trim();
    const city = (values.city ?? "").trim();
    const state = (values.state ?? "").trim();
    const postalCode = (values.postalCode ?? "").trim();
    patch.address =
      line || city || state || postalCode
        ? {
            line: line ? [line] : [],
            city: city || undefined,
            state: state || undefined,
            postalCode: postalCode || undefined,
            country: current?.address?.country ?? "US",
          }
        : undefined;

    const eName = (values.emergencyName ?? "").trim();
    const eRel = (values.emergencyRelationship ?? "").trim();
    const ePhone = (values.emergencyPhone ?? "").trim();
    patch.emergencyContact =
      eName && eRel && ePhone ? { name: eName, relationship: eRel, phone: ePhone } : undefined;
  }

  return patch;
}

/** Form values -> input for `api.patients.create` (receptionist registration). */
export function formValuesToCreate(values: DemographicsFormValues): PatientCreate {
  const patch = formValuesToPatch(values, null);
  return {
    name: patch.name!,
    birthDate: patch.birthDate,
    gender: patch.gender ?? "unknown",
    preferredLanguage: patch.preferredLanguage,
    telecom: patch.telecom ?? [],
    address: patch.address,
    emergencyContact: patch.emergencyContact,
    status: "active",
    demographicsComplete: true,
  };
}
