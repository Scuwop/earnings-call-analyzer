import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Disclaimer } from "@/components/Disclaimer";
import { ScorePill } from "@/components/ScorePill";
import { TrendChart } from "@/components/TrendChart";
import { todayIso } from "@/lib/dates";
import { formatBillions, formatShortDate, methodLabel, signed } from "@/lib/format";
import { companyRecord } from "@/lib/store";

export const revalidate = 86400;

type Params = { ticker: string };

export function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  return params.then(({ ticker }) => ({ title: ticker.toUpperCase() }));
}

export default async function CompanyPage({ params }: { params: Promise<Params> }) {
  const { ticker } = await params;
  const company = companyRecord(ticker);
  if (!company) notFound();
  const today = todayIso();
  const next = company.events.find((event) => event.dateKind === "estimated" && event.date >= today);
  const latestFact = company.fundamentals[company.fundamentals.length - 1];

  return (
    <>
      <p className="text-sm text-muted">
        <Link href="/companies" className="jm-link">
          Companies
        </Link>
      </p>
      <p className="mt-4 text-sm font-medium tracking-wide text-accent uppercase">
        {company.sector}
        {company.bank ? " · Bank" : ""}
      </p>
      <h1 className="font-display mt-2 text-5xl tracking-tight">
        {company.name}{" "}
        <span className="text-muted">{company.ticker}</span>
      </h1>
      <p className="mt-4 max-w-2xl text-muted">
        Quarter history from Form 8-K Item 2.02.{" "}
        <a
          className="jm-link"
          href={`https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${company.cik}&type=8-K`}
        >
          SEC filings for CIK {company.cik}
        </a>
        .
      </p>
      {company.error ? <p className="mt-3 text-sm text-coral">Last seed note: {company.error}</p> : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <section className="desk-card">
          <h2 className="text-xs tracking-wide text-accent uppercase">Latest score</h2>
          <div className="mt-2">
            <ScorePill score={company.analyses[0]?.overallScore ?? null} size="lg" />
          </div>
          <p className="mt-2 text-sm text-muted">{company.analyses[0]?.periodLabel ?? "No scored filing yet"}</p>
        </section>
        <section className="desk-card">
          <h2 className="text-xs tracking-wide text-accent uppercase">Next report</h2>
          {next ? (
            <>
              <p className="font-display mt-2 text-2xl">
                <time dateTime={next.date}>{formatShortDate(next.date)}</time>
              </p>
              <p className="mt-2 text-sm text-muted">{next.estimateNote}</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">No estimate yet.</p>
          )}
        </section>
        <section className="desk-card">
          <h2 className="text-xs tracking-wide text-accent uppercase">Companyfacts</h2>
          <p className="font-display mt-2 text-2xl">{latestFact ? formatBillions(latestFact.val) : "—"}</p>
          <p className="mt-2 text-sm text-muted">
            {latestFact
              ? `${latestFact.fp} FY${latestFact.fy ?? ""} revenue, ${latestFact.concept}`
              : "No quarterly revenue series in companyfacts."}
          </p>
        </section>
      </div>

      <section className="mt-10" aria-labelledby="trend-heading">
        <h2 id="trend-heading" className="font-display text-2xl">
          Score trend
        </h2>
        <div className="desk-card mt-4">
          {company.analyses.length ? (
            <TrendChart analyses={company.analyses} />
          ) : (
            <p className="text-muted">No scores yet.</p>
          )}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="history-heading">
        <h2 id="history-heading" className="font-display text-2xl">
          Quarter history
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">{company.name} earnings history</caption>
            <thead className="text-xs tracking-wide text-muted uppercase">
              <tr>
                <th scope="col" className="py-2 font-medium">Announced</th>
                <th scope="col" className="py-2 font-medium">Period</th>
                <th scope="col" className="py-2 font-medium">Versus prior</th>
                <th scope="col" className="py-2 font-medium">Versus year ago</th>
                <th scope="col" className="py-2 text-right font-medium">Score</th>
              </tr>
            </thead>
            <tbody>
              {company.analyses.map((analysis) => (
                <tr key={analysis.id} className="border-t border-border">
                  <th scope="row" className="py-3 font-medium">
                    <Link href={`/reports/${company.ticker}/${analysis.accession}`} className="hover:text-accent">
                      <time dateTime={analysis.announcementDate}>{formatShortDate(analysis.announcementDate)}</time>
                    </Link>
                    <span className="block font-normal text-muted">{methodLabel(analysis.method, analysis.model)}</span>
                  </th>
                  <td className="py-3">{analysis.periodLabel}</td>
                  <td className="py-3 text-muted">{delta(analysis.comparison.priorQuarter?.scoreDelta)}</td>
                  <td className="py-3 text-muted">{delta(analysis.comparison.yearAgo?.scoreDelta)}</td>
                  <td className="py-3 text-right">
                    <ScorePill score={analysis.overallScore} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {company.fundamentals.length ? (
        <section className="mt-10" aria-labelledby="facts-heading">
          <h2 id="facts-heading" className="font-display text-2xl">
            Revenue from companyfacts
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {company.fundamentals.slice(-8).map((point) => (
              <li key={`${point.fy}-${point.fp}-${point.end}`} className="desk-card">
                <p className="text-xs text-muted">
                  {point.fp} {point.fy}
                </p>
                <p className="font-display text-xl">{formatBillions(point.val)}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Disclaimer />
    </>
  );
}

function delta(value: number | undefined): string {
  if (value == null) return "—";
  return signed(value);
}
