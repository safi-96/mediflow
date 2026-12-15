import { z } from "zod";
import { CodingSchema, IdSchema, IsoDateTimeSchema } from "./common";
import { SourceRefSchema } from "./entities";

/** Every extracted item carries confidence + a pointer to the source text. */
const extracted = {
  confidence: z.number().min(0).max(1),
  source: SourceRefSchema,
};

export const ExtractionResultSchema = z.object({
  documentId: IdSchema,
  generatedAt: IsoDateTimeSchema,
  /** Always true: AI output is a draft until a provider approves it. */
  isDraft: z.literal(true).default(true),
  /** What the mock AI recognised, e.g. "Lab report". */
  documentKind: z.string().default("Document"),
  /** One plain-language sentence describing the document. */
  summary: z.string().default(""),
  demographicsHints: z
    .array(z.object({ field: z.string(), value: z.string(), ...extracted }))
    .default([]),
  medications: z
    .array(
      z.object({
        name: z.string(),
        dose: z.string().optional(),
        frequency: z.string().optional(),
        ...extracted,
      }),
    )
    .default([]),
  allergies: z
    .array(z.object({ substance: z.string(), reaction: z.string().optional(), ...extracted }))
    .default([]),
  diagnoses: z
    .array(z.object({ coding: CodingSchema.partial({ system: true, code: true }), ...extracted }))
    .default([]),
  vitals: z
    .array(z.object({ name: z.string(), value: z.number(), unit: z.string(), ...extracted }))
    .default([]),
  labResults: z
    .array(
      z.object({
        name: z.string(),
        value: z.string(),
        unit: z.string().optional(),
        flag: z.string().optional(),
        referenceRange: z.string().optional(),
        ...extracted,
      }),
    )
    .default([]),
  /** Advice the document itself gives (e.g. "repeat panel in 3 months"). Quoted, never invented. */
  recommendations: z.array(z.object({ text: z.string(), ...extracted })).default([]),
  missingInformation: z.array(z.string()).default([]),
});
export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

export const NoteDraftSchema = z.object({
  patientId: IdSchema,
  appointmentId: IdSchema.optional(),
  generatedAt: IsoDateTimeSchema,
  subjective: z.string(),
  objective: z.string(),
  assessment: z.string(),
  plan: z.string(),
  missingInformation: z.array(z.string()).default([]),
  sources: z.array(SourceRefSchema).default([]),
  status: z.literal("ai_draft").default("ai_draft"),
});
export type NoteDraft = z.infer<typeof NoteDraftSchema>;
