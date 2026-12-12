import { z } from "zod";
import { DIMENSION_KEYS } from "./rubric";

export const flagSchema = z.object({
  title: z.string().min(3).max(80),
  quote: z.string().min(20).max(360),
});

export const dimensionSchema = z.object({
  key: z.enum(DIMENSION_KEYS),
  label: z.string().min(3).max(80),
  weight: z.number().int().min(1).max(100),
  score: z.number().int().min(0).max(100),
  note: z.string().min(8).max(500),
});

export const guidanceStanceSchema = z.enum([
  "raised",
  "maintained",
  "lowered",
  "withdrawn",
  "unclear",
]);

export const comparisonSideSchema = z.object({
  id: z.string().min(3),
  periodLabel: z.string().min(2).max(80),
  score: z.number().int().min(0).max(100),
  scoreDelta: z.number().int().min(-100).max(100),
  guidanceChange: z.string().min(8).max(400),
  languageChange: z.string().min(8).max(500),
});

export const analysisSchema = z.object({
  version: z.literal(1),
  id: z.string().min(3),
  ticker: z.string().min(1).max(12),
  company: z.string().min(1).max(80),
  periodLabel: z.string().min(2).max(80),
  fiscalQuarter: z.number().int().min(1).max(4).nullable(),
  fiscalYear: z.number().int().min(1990).max(2100).nullable(),
  announcementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  accession: z.string().min(4),
  method: z.enum(["ai", "deterministic-fallback"]),
  model: z.string().min(3).nullable(),
  overallScore: z.number().int().min(0).max(100),
  dimensions: z.array(dimensionSchema).length(5),
  summary: z.string().min(40).max(800),
  guidanceSummary: z.string().min(8).max(500),
  languageNotes: z.string().min(8).max(500),
  guidanceStance: guidanceStanceSchema,
  toneWords: z.array(z.string()).max(12),
  cautionWords: z.array(z.string()).max(12),
  greenFlags: z.array(flagSchema).max(4),
  redFlags: z.array(flagSchema).max(4),
  source: z.object({
    kind: z.literal("sec-8k-exhibit"),
    description: z.string().min(20).max(400),
    exhibits: z.array(z.string()).min(1).max(4),
    exhibitUrls: z.array(z.string()).max(4),
    filingUrl: z.string().min(12),
    charCount: z.number().int().nonnegative(),
    analyzedCharCount: z.number().int().nonnegative(),
    preview: z.string().max(420),
  }),
  comparison: z.object({
    priorQuarter: comparisonSideSchema.nullable(),
    yearAgo: comparisonSideSchema.nullable(),
  }),
});

export type Analysis = z.infer<typeof analysisSchema>;
export type GuidanceStance = z.infer<typeof guidanceStanceSchema>;
export type Flag = z.infer<typeof flagSchema>;

/** What the model is allowed to invent. Quotes are checked against the filing afterwards. */
export const aiDraftSchema = z.object({
  dimensions: z
    .array(
      z.object({
        key: z.enum(DIMENSION_KEYS),
        score: z.number().min(0).max(100),
        note: z.string().min(8).max(400),
      }),
    )
    .length(5),
  summary: z.string().min(40).max(700),
  guidanceSummary: z.string().min(8).max(400),
  languageNotes: z.string().min(8).max(400),
  greenFlags: z.array(flagSchema).max(4),
  redFlags: z.array(flagSchema).max(4),
});

export type AiDraft = z.infer<typeof aiDraftSchema>;

export const DEFAULT_MODEL = "google/gemini-2.5-flash-lite";
