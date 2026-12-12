import type { RevenuePoint } from "./facts";
import type { Analysis } from "./schema";

export type CalendarEvent = {
  id: string;
  ticker: string;
  company: string;
  sector: string;
  bank: boolean;
  date: string;
  dateKind: "reported" | "estimated";
  periodLabel: string;
  fiscalQuarter: number | null;
  fiscalYear: number | null;
  accession: string | null;
  filingUrl: string | null;
  reportDate: string | null;
  score: number | null;
  method: Analysis["method"] | null;
  estimateNote: string | null;
  analysisId: string | null;
};

export type CompanyRecord = {
  ticker: string;
  name: string;
  cik: string;
  sector: string;
  bank: boolean;
  rank: number;
  events: CalendarEvent[];
  analyses: Analysis[];
  fundamentals: RevenuePoint[];
  error: string | null;
};

export type Bundle = {
  generatedAt: string | null;
  scoringMethod: "ai" | "deterministic-fallback" | "mixed" | "empty";
  model: string | null;
  quarters: number;
  companies: CompanyRecord[];
};

export type Overlay = {
  updatedAt: string;
  analyses: Analysis[];
  events: CalendarEvent[];
};

export function emptyBundle(): Bundle {
  return {
    generatedAt: null,
    scoringMethod: "empty",
    model: null,
    quarters: 8,
    companies: [],
  };
}
