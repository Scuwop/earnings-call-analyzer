import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { draftWithAi, activeModel, aiConfigured } from "./ai";
import { withComparisons } from "./compare";
import { advanceFiscalPeriod, estimateUpcoming, parseFiscalPeriod, todayIso } from "./dates";
import { pickEarningExhibits, type FilingIndex } from "./edgar";
import { gatherEarningsFilings } from "./filings";
import { extractQuarterlyRevenue, yoyFromFacts, type CompanyFacts } from "./facts";
import { htmlToText } from "./html";
import type { CalendarEvent, Overlay } from "./model";
import { analysisSchema, type Analysis } from "./schema";
import { scoreFiling } from "./score";
import { companyFactsUrl, filingIndexHtml, filingIndexUrl, secFetch } from "./sec";
import { cacheDirectory, getBundle, readOverlay } from "./store";
import { UNIVERSE, type UniverseCompany } from "./universe";

export type RefreshResult = {
  checked: string[];
  newFilings: string[];
  analyzed: string | null;
  method: Analysis["method"] | null;
  error: string | null;
};

/** Daily catch-up. Scores at most one new filing and writes the runtime cache, never the page view. */
export async function refreshLatest(now = new Date()): Promise<RefreshResult> {
  const today = todayIso(now);
  const bundle = getBundle();
  const known = new Set(bundle.companies.flatMap((company) => company.analyses.map((analysis) => analysis.accession)));
  const day = Math.floor(now.getTime() / 86_400_000);
  const slice: UniverseCompany[] = [];
  for (let offset = 0; offset < 8; offset += 1) {
    const company = UNIVERSE[(day + offset) % UNIVERSE.length];
    if (company) slice.push(company);
  }

  const result: RefreshResult = {
    checked: slice.map((company) => company.ticker),
    newFilings: [],
    analyzed: null,
    method: null,
    error: null,
  };
  const overlay = readOverlay() ?? { updatedAt: new Date().toISOString(), analyses: [], events: [] };
  const model = aiConfigured() ? activeModel() : null;

  for (const company of slice) {
    try {
      const filings = await gatherEarningsFilings(company.cik, 8);
      const fresh = filings.filter((filing) => !known.has(filing.accessionNumber));
      for (const filing of fresh) result.newFilings.push(`${company.ticker}:${filing.accessionNumber}`);
      const target = fresh[0];
      if (!target || result.analyzed) {
        if (filings.length) {
          const estimates = replaceEstimates(company, filings.map((filing) => filing.filingDate), today, overlay);
          overlay.events = estimates;
        }
        continue;
      }

      const index = await readJson<FilingIndex>(filingIndexUrl(company.cik, target.accessionNumber));
      const exhibits = pickEarningExhibits(index).slice(0, 2);
      if (!exhibits.length) throw new Error(`${company.ticker} has no EX-99`);
      const chunks: string[] = [];
      for (const exhibit of exhibits) {
        const response = await secFetch(exhibit.url);
        if (!response.ok) throw new Error(`exhibit ${response.status}`);
        chunks.push(htmlToText(await response.text()));
      }
      const text = chunks.join("\n\n").trim();
      const period = parseFiscalPeriod(text, target.reportDate || null);
      let xbrl: number | null = null;
      try {
        const facts = await readJson<CompanyFacts>(companyFactsUrl(company.cik));
        xbrl = yoyFromFacts(extractQuarterlyRevenue(facts), target.reportDate || null);
      } catch {
        xbrl = null;
      }
      const ai = await draftWithAi({
        company: company.name,
        ticker: company.ticker,
        periodLabel: period.periodLabel,
        text,
      });
      const seeded = bundle.companies.find((item) => item.ticker === company.ticker)?.analyses ?? [];
      const analysis = analysisSchema.parse(
        scoreFiling({
          id: `${company.ticker}:${target.accessionNumber}`,
          ticker: company.ticker,
          company: company.name,
          periodLabel: period.periodLabel,
          fiscalQuarter: period.fiscalQuarter,
          fiscalYear: period.fiscalYear,
          announcementDate: target.filingDate,
          reportDate: target.reportDate || null,
          accession: target.accessionNumber,
          text,
          exhibits: exhibits.map((exhibit) => exhibit.type),
          exhibitUrls: exhibits.map((exhibit) => exhibit.url),
          filingUrl: filingIndexHtml(company.cik, target.accessionNumber),
          xbrlRevenueChangePct: xbrl,
          ai,
          model,
        }),
      );
      const compared = withComparisons([...seeded.filter((item) => item.id !== analysis.id), analysis]);
      const saved = compared.find((item) => item.id === analysis.id) ?? analysis;
      overlay.analyses = [...overlay.analyses.filter((item) => item.id !== saved.id), saved];
      overlay.events = [
        ...overlay.events.filter((event) => event.ticker !== company.ticker || event.dateKind !== "estimated"),
        {
          id: saved.id,
          ticker: company.ticker,
          company: company.name,
          sector: company.sector,
          bank: company.bank,
          date: saved.announcementDate,
          dateKind: "reported",
          periodLabel: saved.periodLabel,
          fiscalQuarter: saved.fiscalQuarter,
          fiscalYear: saved.fiscalYear,
          accession: saved.accession,
          filingUrl: saved.source.filingUrl,
          reportDate: saved.reportDate,
          score: saved.overallScore,
          method: saved.method,
          estimateNote: null,
          analysisId: saved.id,
        },
        ...estimateEvents(
          company,
          [...filings.map((filing) => filing.filingDate), saved.announcementDate],
          today,
          saved.fiscalQuarter,
          saved.fiscalYear,
        ),
      ];
      result.analyzed = saved.id;
      result.method = saved.method;
      known.add(saved.accession);
    } catch (error) {
      result.error = error instanceof Error ? error.message : "refresh failed";
    }
  }

  overlay.updatedAt = new Date().toISOString();
  const dir = cacheDirectory();
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "overlay.json"), JSON.stringify(overlay));
  return result;
}

function replaceEstimates(
  company: UniverseCompany,
  dates: string[],
  today: string,
  overlay: Overlay,
): CalendarEvent[] {
  const record = getBundle().companies.find((item) => item.ticker === company.ticker);
  const latest = record?.analyses[0];
  return [
    ...overlay.events.filter((event) => event.ticker !== company.ticker || event.dateKind !== "estimated"),
    ...estimateEvents(company, dates, today, latest?.fiscalQuarter ?? null, latest?.fiscalYear ?? null),
  ];
}

function estimateEvents(
  company: UniverseCompany,
  dates: string[],
  today: string,
  quarter: number | null,
  year: number | null,
): CalendarEvent[] {
  return estimateUpcoming(dates, { count: 4, today }).map((estimate) => {
    const period = advanceFiscalPeriod(quarter, year, estimate.stepsAhead);
    return {
      id: `${company.ticker}:est:${estimate.date}`,
      ticker: company.ticker,
      company: company.name,
      sector: company.sector,
      bank: company.bank,
      date: estimate.date,
      dateKind: "estimated" as const,
      periodLabel: period.periodLabel,
      fiscalQuarter: period.fiscalQuarter,
      fiscalYear: period.fiscalYear,
      accession: null,
      filingUrl: null,
      reportDate: null,
      score: null,
      method: null,
      estimateNote: `Estimated from the median ${estimate.medianGapDays}-day gap across ${estimate.sampleSize} reported dates. Not a company-announced date.`,
      analysisId: null,
    };
  });
}

async function readJson<T>(url: string): Promise<T> {
  const response = await secFetch(url);
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return (await response.json()) as T;
}
