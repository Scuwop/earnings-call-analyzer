import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { activeModel, aiConfigured, draftWithAi } from "../lib/ai";
import { withComparisons } from "../lib/compare";
import { advanceFiscalPeriod, estimateUpcoming, parseFiscalPeriod, todayIso } from "../lib/dates";
import { pickEarningExhibits, type FilingIndex } from "../lib/edgar";
import { extractQuarterlyRevenue, yoyFromFacts, type CompanyFacts, type RevenuePoint } from "../lib/facts";
import { gatherEarningsFilings } from "../lib/filings";
import { htmlToText } from "../lib/html";
import type { Bundle, CalendarEvent, CompanyRecord } from "../lib/model";
import { analysisSchema, type Analysis } from "../lib/schema";
import { scoreFiling } from "../lib/score";
import { companyFactsUrl, filingIndexHtml, filingIndexUrl, secFetch } from "../lib/sec";
import { UNIVERSE, type UniverseCompany } from "../lib/universe";

const quarters = Number(process.env.SEED_QUARTERS || 8);
const only = new Set(
  (process.env.SEED_TICKERS || "")
    .split(",")
    .map((ticker) => ticker.trim().toUpperCase())
    .filter(Boolean),
);
const force = process.argv.includes("--force");
const outFile = path.join(process.cwd(), "data", "seed", "bundle.json");

async function main(): Promise<void> {
  const today = todayIso();
  const model = aiConfigured() ? activeModel() : null;
  console.log(
    model
      ? `Seeding with AI model ${model}${force ? " (force)" : ""}`
      : `AI_GATEWAY_API_KEY is not set. Seeding with the deterministic fallback scorer${force ? " (force)" : ""}.`,
  );
  const byTicker = new Map(readExisting().map((company) => [company.ticker, company]));
  const selected = UNIVERSE.filter((company) => only.size === 0 || only.has(company.ticker));
  for (const company of selected) {
    console.log(`\n${company.ticker} ${company.name}`);
    try {
      byTicker.set(company.ticker, await seedCompany(company, today, model));
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error(`  failed: ${message}`);
      byTicker.set(company.ticker, emptyCompany(company, message));
    }
    writeBundle(ordered(byTicker), model);
  }
  const bundle = writeBundle(ordered(byTicker), model);
  const scored = bundle.companies.reduce((sum, company) => sum + company.analyses.length, 0);
  console.log(`\nWrote ${bundle.companies.length} companies, ${scored} analyses, method ${bundle.scoringMethod}.`);
}

async function seedCompany(company: UniverseCompany, today: string, model: string | null): Promise<CompanyRecord> {
  const filings = await gatherEarningsFilings(company.cik, quarters);
  console.log(`  ${filings.length} item 2.02 filings`);

  let fundamentals: RevenuePoint[] = [];
  try {
    const facts = await readJson<CompanyFacts>(companyFactsUrl(company.cik));
    fundamentals = extractQuarterlyRevenue(facts);
    console.log(`  ${fundamentals.length} companyfacts revenue points (${fundamentals[0]?.concept ?? "none"})`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "facts failed";
    console.log(`  companyfacts skipped: ${message}`);
  }

  const analyses: Analysis[] = [];
  const reported: CalendarEvent[] = [];
  for (const filing of filings) {
    const filingUrl = filingIndexHtml(company.cik, filing.accessionNumber);
    const id = `${company.ticker}:${filing.accessionNumber}`;
    try {
      const index = await readJson<FilingIndex>(filingIndexUrl(company.cik, filing.accessionNumber));
      const exhibits = pickEarningExhibits(index);
      if (!exhibits.length) throw new Error("no EX-99 exhibit");
      const chunks: string[] = [];
      for (const exhibit of exhibits.slice(0, 2)) {
        const response = await secFetch(exhibit.url);
        if (!response.ok) throw new Error(`exhibit ${response.status}`);
        chunks.push(htmlToText(await response.text()));
      }
      const text = chunks.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
      if (text.length < 200) throw new Error("exhibit text too short");
      const period = parseFiscalPeriod(text, filing.reportDate || null);
      const xbrl = yoyFromFacts(fundamentals, filing.reportDate || null);
      const ai = await draftWithAi({
        company: company.name,
        ticker: company.ticker,
        periodLabel: period.periodLabel,
        text,
      });
      const analysis = scoreFiling({
        id,
        ticker: company.ticker,
        company: company.name,
        periodLabel: period.periodLabel,
        fiscalQuarter: period.fiscalQuarter,
        fiscalYear: period.fiscalYear,
        announcementDate: filing.filingDate,
        reportDate: filing.reportDate || null,
        accession: filing.accessionNumber,
        text,
        exhibits: exhibits.map((exhibit) => exhibit.type),
        exhibitUrls: exhibits.map((exhibit) => exhibit.url),
        filingUrl,
        xbrlRevenueChangePct: xbrl,
        ai,
        model,
      });
      const checked = analysisSchema.parse(analysis);
      analyses.push(checked);
      reported.push(eventFromAnalysis(company, checked));
      console.log(
        `  ${filing.filingDate} ${period.periodLabel} score ${checked.overallScore} (${checked.method})`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "filing failed";
      console.log(`  ${filing.filingDate} skipped: ${message}`);
      const period = parseFiscalPeriod("", filing.reportDate || null);
      reported.push({
        id,
        ticker: company.ticker,
        company: company.name,
        sector: company.sector,
        bank: company.bank,
        date: filing.filingDate,
        dateKind: "reported",
        periodLabel: period.periodLabel,
        fiscalQuarter: period.fiscalQuarter,
        fiscalYear: period.fiscalYear,
        accession: filing.accessionNumber,
        filingUrl,
        reportDate: filing.reportDate || null,
        score: null,
        method: null,
        estimateNote: null,
        analysisId: null,
      });
    }
  }

  const compared = withComparisons(analyses);
  for (const analysis of compared) analysisSchema.parse(analysis);
  const byId = new Map(compared.map((analysis) => [analysis.id, analysis]));
  for (const event of reported) {
    const analysis = event.analysisId ? byId.get(event.analysisId) : undefined;
    if (!analysis) continue;
    event.score = analysis.overallScore;
    event.method = analysis.method;
    event.periodLabel = analysis.periodLabel;
    event.fiscalQuarter = analysis.fiscalQuarter;
    event.fiscalYear = analysis.fiscalYear;
  }

  const latest = [...compared].sort((a, b) => b.announcementDate.localeCompare(a.announcementDate))[0];
  const estimates = estimateUpcoming(
    reported.map((event) => event.date),
    { count: 4, today },
  );
  const estimatedEvents: CalendarEvent[] = estimates.map((estimate) => {
    const period = advanceFiscalPeriod(latest?.fiscalQuarter ?? null, latest?.fiscalYear ?? null, estimate.stepsAhead);
    return {
      id: `${company.ticker}:est:${estimate.date}`,
      ticker: company.ticker,
      company: company.name,
      sector: company.sector,
      bank: company.bank,
      date: estimate.date,
      dateKind: "estimated",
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

  return {
    ticker: company.ticker,
    name: company.name,
    cik: company.cik,
    sector: company.sector,
    bank: company.bank,
    rank: company.rank,
    events: [...reported, ...estimatedEvents].sort((a, b) => a.date.localeCompare(b.date)),
    analyses: compared,
    fundamentals,
    error: null,
  };
}

function eventFromAnalysis(company: UniverseCompany, analysis: Analysis): CalendarEvent {
  return {
    id: analysis.id,
    ticker: company.ticker,
    company: company.name,
    sector: company.sector,
    bank: company.bank,
    date: analysis.announcementDate,
    dateKind: "reported",
    periodLabel: analysis.periodLabel,
    fiscalQuarter: analysis.fiscalQuarter,
    fiscalYear: analysis.fiscalYear,
    accession: analysis.accession,
    filingUrl: analysis.source.filingUrl,
    reportDate: analysis.reportDate,
    score: analysis.overallScore,
    method: analysis.method,
    estimateNote: null,
    analysisId: analysis.id,
  };
}

function emptyCompany(company: UniverseCompany, error: string): CompanyRecord {
  return {
    ticker: company.ticker,
    name: company.name,
    cik: company.cik,
    sector: company.sector,
    bank: company.bank,
    rank: company.rank,
    events: [],
    analyses: [],
    fundamentals: [],
    error,
  };
}

async function readJson<T>(url: string): Promise<T> {
  const response = await secFetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return (await response.json()) as T;
}

function readExisting(): CompanyRecord[] {
  try {
    const parsed = JSON.parse(readFileSync(outFile, "utf8")) as Bundle;
    return Array.isArray(parsed.companies) ? parsed.companies : [];
  } catch {
    return [];
  }
}

function ordered(byTicker: Map<string, CompanyRecord>): CompanyRecord[] {
  return UNIVERSE.map((company) => byTicker.get(company.ticker)).filter((company): company is CompanyRecord => Boolean(company));
}

function writeBundle(companies: CompanyRecord[], model: string | null): Bundle {
  const methods = new Set(companies.flatMap((company) => company.analyses.map((analysis) => analysis.method)));
  let scoringMethod: Bundle["scoringMethod"] = "empty";
  if (methods.size === 1 && methods.has("ai")) scoringMethod = "ai";
  else if (methods.size === 1 && methods.has("deterministic-fallback")) scoringMethod = "deterministic-fallback";
  else if (methods.size > 1) scoringMethod = "mixed";
  const bundle: Bundle = {
    generatedAt: new Date().toISOString(),
    scoringMethod,
    model: scoringMethod === "ai" || scoringMethod === "mixed" ? model : null,
    quarters,
    companies,
  };
  mkdirSync(path.dirname(outFile), { recursive: true });
  const temp = `${outFile}.tmp`;
  writeFileSync(temp, JSON.stringify(bundle));
  renameSync(temp, outFile);
  return bundle;
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
