import { z } from "zod";

/** ISO-8601 timestamp string (UTC), e.g. 2026-01-31T09:30:00.000Z */
export const IsoDateTimeSchema = z.iso.datetime();
/** Calendar date string YYYY-MM-DD */
export const IsoDateSchema = z.iso.date();

export const IdSchema = z.string().min(1);

/** FHIR HumanName (simplified) */
export const HumanNameSchema = z.object({
  given: z.array(z.string().min(1)).min(1),
  family: z.string().min(1),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
});
export type HumanName = z.infer<typeof HumanNameSchema>;

/** FHIR ContactPoint */
export const ContactPointSchema = z.object({
  system: z.enum(["phone", "email", "sms"]),
  value: z.string().min(1),
  use: z.enum(["home", "work", "mobile"]).optional(),
});
export type ContactPoint = z.infer<typeof ContactPointSchema>;

/** FHIR Address */
export const AddressSchema = z.object({
  line: z.array(z.string()).default([]),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().optional(),
});
export type Address = z.infer<typeof AddressSchema>;

/** FHIR Identifier */
export const IdentifierSchema = z.object({
  system: z.string(),
  value: z.string(),
  type: z.string().optional(), // e.g. "MR" medical record number
});
export type Identifier = z.infer<typeof IdentifierSchema>;

/** FHIR Coding / CodeableConcept (simplified: one coding + text) */
export const CodingSchema = z.object({
  system: z.string(), // e.g. http://loinc.org, http://hl7.org/fhir/sid/icd-10-cm
  code: z.string(),
  display: z.string(),
});
export type Coding = z.infer<typeof CodingSchema>;

export const EmergencyContactSchema = z.object({
  name: z.string().min(1),
  relationship: z.string().min(1),
  phone: z.string().min(1),
});
export type EmergencyContact = z.infer<typeof EmergencyContactSchema>;

/** Standard system URIs used across the app. */
export const SYSTEMS = {
  loinc: "http://loinc.org",
  icd10: "http://hl7.org/fhir/sid/icd-10-cm",
  mrn: "urn:mediflow:mrn",
  memberId: "urn:mediflow:member-id",
} as const;

/** Common LOINC vitals used by the demo. */
export const LOINC_VITALS = {
  heartRate: { code: "8867-4", display: "Heart rate", unit: "bpm" },
  systolicBp: { code: "8480-6", display: "Systolic blood pressure", unit: "mmHg" },
  diastolicBp: { code: "8462-4", display: "Diastolic blood pressure", unit: "mmHg" },
  temperature: { code: "8310-5", display: "Body temperature", unit: "°C" },
  weight: { code: "29463-7", display: "Body weight", unit: "kg" },
  height: { code: "8302-2", display: "Body height", unit: "cm" },
  spo2: { code: "2708-6", display: "Oxygen saturation", unit: "%" },
  respiratoryRate: { code: "9279-1", display: "Respiratory rate", unit: "/min" },
} as const;
