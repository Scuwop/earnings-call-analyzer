import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import seed from "@/data/seed/bundle.json";
import type { Analysis } from "./schema";
import type { Bundle, CalendarEvent, CompanyRecord, Overlay } from "./model";

const bundle = seed as Bundle;

export function cacheDirectory(): string {
  if (process.env.EARNINGS_CACHE_DIR) return process.env.EARNINGS_CACHE_DIR;
  if (process.env.VERCEL) return "/tmp/earnings-cache";
  return path.join(process.cwd(), "data", "runtime-cache");
}

export function readOverlay(): Overlay | null {
  const file = path.join(cacheDirectory(), "overlay.json");
  if (!existsSync(file)) return null;
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as Overlay;
    if (!parsed || !Array.isArray(parsed.analyses) || !Array.isArray(parsed.events)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getBundle(): Bundle {
  return applyOverlay(bundle, readOverlay());
}

export function applyOverlay(base: Bundle, overlay: Overlay | null): Bundle {
  if (!overlay) return base;
  const companies = base.companies.map((company) => ({
    ...company,
    events: company.events.map((event) => ({ ...event })),
    analyses: company.analyses.map((analysis) => ({ ...analysis })),
  }));
  const byTicker = new Map(companies.map((company) => [company.ticker, company]));

  const tickersWithEstimates = new Set(
    overlay.events.filter((event) => event.dateKind === "estimated").map((event) => event.ticker),
  );
  for (const ticker of tickersWithEstimates) {
    const company = byTicker.get(ticker);
    if (!company) continue;
    company.events = company.events.filter((event) => event.dateKind !== "estimated");
  }

  for (const event of overlay.events) {
    const company = byTicker.get(event.ticker);
    if (!company) continue;
    const index = company.events.findIndex((item) => item.id === event.id);
    if (index >= 0) company.events[index] = event;
    else company.events.push(event);
  }

  for (const analysis of overlay.analyses) {
    const company = byTicker.get(analysis.ticker);
    if (!company) continue;
    const index = company.analyses.findIndex((item) => item.id === analysis.id);
    if (index >= 0) company.analyses[index] = analysis;
    else company.analyses.push(analysis);
    const event = company.events.find((item) => item.analysisId === analysis.id || item.accession === analysis.accession);
    if (event) {
      event.score = analysis.overallScore;
      event.method = analysis.method;
      event.analysisId = analysis.id;
    }
  }

  for (const company of companies) {
    company.events.sort((a, b) => a.date.localeCompare(b.date) || a.ticker.localeCompare(b.ticker));
    company.analyses.sort((a, b) => b.announcementDate.localeCompare(a.announcementDate));
  }

  return { ...base, companies };
}

export function allCompanies(): CompanyRecord[] {
  return [...getBundle().companies].sort((a, b) => a.rank - b.rank);
}

export function allEvents(): CalendarEvent[] {
  return allCompanies()
    .flatMap((company) => company.events)
    .sort((a, b) => a.date.localeCompare(b.date) || a.ticker.localeCompare(b.ticker));
}

export function companyRecord(ticker: string): CompanyRecord | undefined {
  const key = ticker.toUpperCase();
  return allCompanies().find((company) => company.ticker === key);
}

export function analysisRecord(ticker: string, id: string): { company: CompanyRecord; analysis: Analysis } | undefined {
  const company = companyRecord(ticker);
  if (!company) return undefined;
  const analysis = company.analyses.find((item) => item.id === id || item.accession === id);
  if (!analysis) return undefined;
  return { company, analysis };
}

export function seedMeta(): Pick<Bundle, "generatedAt" | "scoringMethod" | "model" | "quarters"> {
  const current = getBundle();
  return {
    generatedAt: current.generatedAt,
    scoringMethod: current.scoringMethod,
    model: current.model,
    quarters: current.quarters,
  };
}
