import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { EventRow } from "@/components/CalendarBoard";
import { ScorePill } from "@/components/ScorePill";
import { formatShortDate, methodLabel } from "@/lib/format";
import { RUBRIC } from "@/lib/rubric";
import { allCompanies, allEvents, seedMeta } from "@/lib/store";
import { todayIso } from "@/lib/dates";

export const revalidate = 86400;

export default function HomePage() {
  const today = todayIso();
  const companies = allCompanies();
  const events = allEvents();
  const meta = seedMeta();
  const scored = companies.reduce((sum, company) => sum + company.analyses.length, 0);
  const coming = events.filter((event) => event.date >= today).slice(0, 6);
  const recent = companies
    .flatMap((company) => company.analyses)
    .sort((a, b) => b.announcementDate.localeCompare(a.announcementDate))
    .slice(0, 5);
  const banks = companies.filter((company) => company.bank).length;

  return (
    <>
      <p className="text-sm font-medium tracking-wide text-accent">finance @ st. edward&apos;s · ai/ml builder</p>
      <h1 className="font-display mt-3 max-w-3xl text-5xl leading-[1.05] font-medium tracking-tight sm:text-6xl">
        What management said.
      </h1>
      <p className="mt-5 max-w-xl text-lg text-muted">
        An earnings calendar for the largest US companies and the major banks, scored from the 8-K
        exhibit they filed with the SEC. Built by Julian Menjivar.
      </p>

      {meta.scoringMethod === "deterministic-fallback" ? (
        <p className="mt-4 max-w-xl text-sm text-muted">
          Scores in this copy were produced by the deterministic fallback scorer, so the desk still
          works with the gateway offline. {methodLabel(meta.scoringMethod, meta.model)}.
        </p>
      ) : null}
      {meta.scoringMethod === "empty" ? (
        <p className="mt-4 text-sm text-muted">Seed data has not been generated yet. Run npm run seed.</p>
      ) : null}

      <ul className="mt-8 grid gap-3 sm:grid-cols-3">
        <li className="desk-card">
          <p className="text-xs tracking-wide text-accent uppercase">Universe</p>
          <p className="font-display mt-2 text-3xl">{companies.length}</p>
          <p className="text-sm text-muted">Companies, including {banks} major banks</p>
        </li>
        <li className="desk-card">
          <p className="text-xs tracking-wide text-accent uppercase">Filings scored</p>
          <p className="font-display mt-2 text-3xl">{scored}</p>
          <p className="text-sm text-muted">Cached. A page view never calls a model.</p>
        </li>
        <li className="desk-card">
          <p className="text-xs tracking-wide text-accent uppercase">Text read</p>
          <p className="font-display mt-2 text-3xl">EX-99</p>
          <p className="text-sm text-muted">Press release and prepared remarks. Not a transcript.</p>
        </li>
      </ul>

      <section className="mt-12" aria-labelledby="upcoming-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="upcoming-heading" className="font-display text-2xl">
            Coming up
          </h2>
          <Link href="/calendar" className="jm-link text-sm">
            Open the calendar
          </Link>
        </div>
        <ul className="mt-4 space-y-3">
          {coming.length === 0 ? <li className="text-muted">No upcoming dates in the seed yet.</li> : null}
          {coming.map((event) => (
            <li key={event.id}>
              <EventRow event={event} />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12" aria-labelledby="recent-heading">
        <h2 id="recent-heading" className="font-display text-2xl">
          Latest scored filings
        </h2>
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {recent.map((analysis) => (
            <li key={analysis.id} className="flex items-center justify-between gap-4 py-3">
              <div>
                <Link href={`/reports/${analysis.ticker}/${analysis.accession}`} className="hover:text-accent">
                  <span className="font-medium">{analysis.ticker}</span>
                  <span className="text-muted"> · {analysis.periodLabel}</span>
                </Link>
                <p className="text-sm text-muted">
                  <time dateTime={analysis.announcementDate}>{formatShortDate(analysis.announcementDate)}</time>
                  {" · "}
                  {methodLabel(analysis.method, analysis.model)}
                </p>
              </div>
              <ScorePill score={analysis.overallScore} />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12" aria-labelledby="rubric-heading">
        <h2 id="rubric-heading" className="font-display text-2xl">
          How a score is built
        </h2>
        <p className="mt-2 max-w-2xl text-muted">
          The overall number is a weighted average. The same weights are used for the model and for
          the fallback, and the overall score is recomputed in code so a model cannot move the weights.
        </p>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2">
          {RUBRIC.map((item) => (
            <li key={item.key} className="desk-card">
              <p className="text-xs tracking-wide text-accent uppercase">{item.weight} points</p>
              <h3 className="font-display mt-1 text-xl">{item.label}</h3>
              <p className="mt-2 text-sm text-muted">{item.help}</p>
            </li>
          ))}
        </ol>
      </section>

      <Disclaimer />
    </>
  );
}
