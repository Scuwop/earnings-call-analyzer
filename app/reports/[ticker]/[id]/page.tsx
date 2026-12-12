import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Disclaimer } from "@/components/Disclaimer";
import { ScorePill } from "@/components/ScorePill";
import { TrendChart } from "@/components/TrendChart";
import { formatShortDate, methodLabel, signed } from "@/lib/format";
import { RUBRIC, scoreBand } from "@/lib/rubric";
import type { Analysis } from "@/lib/schema";
import { analysisRecord } from "@/lib/store";

export const revalidate = 86400;

type Params = { ticker: string; id: string };

export function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  return params.then(async ({ ticker, id }) => {
    const found = analysisRecord(ticker, id);
    return { title: found ? `${found.analysis.ticker} ${found.analysis.periodLabel}` : "Report" };
  });
}

export default async function ReportPage({ params }: { params: Promise<Params> }) {
  const { ticker, id } = await params;
  const found = analysisRecord(ticker, decodeURIComponent(id));
  if (!found) notFound();
  const { company, analysis } = found;
  const band = scoreBand(analysis.overallScore);

  return (
    <>
      <p className="text-sm text-muted">
        <Link href={`/companies/${company.ticker}`} className="jm-link">
          {company.ticker}
        </Link>
      </p>
      <p className="mt-4 text-sm font-medium tracking-wide text-accent uppercase">
        {analysis.periodLabel} · <time dateTime={analysis.announcementDate}>{formatShortDate(analysis.announcementDate)}</time>
      </p>
      <h1 className="font-display mt-2 text-4xl tracking-tight sm:text-5xl">{company.name}</h1>
      <p className="mt-3 text-sm text-muted">{methodLabel(analysis.method, analysis.model)}</p>

      <div className="mt-6 grid gap-4 md:grid-cols-[auto_1fr] md:items-end">
        <div>
          <p className="text-xs tracking-wide text-muted uppercase">Overall</p>
          <ScorePill score={analysis.overallScore} size="lg" />
          <p className="mt-2 text-sm text-muted">Band: {band}</p>
        </div>
        <p className="max-w-2xl text-lg">{analysis.summary}</p>
      </div>

      <section className="mt-10" aria-labelledby="rubric-heading">
        <h2 id="rubric-heading" className="font-display text-2xl">
          Rubric
        </h2>
        <ol className="mt-4 space-y-4">
          {analysis.dimensions.map((dimension) => {
            const help = RUBRIC.find((item) => item.key === dimension.key);
            return (
              <li key={dimension.key}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-medium">
                    {dimension.label}
                    <span className="text-muted"> · {dimension.weight}%</span>
                  </h3>
                  <span className="font-display text-2xl">{dimension.score}</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-border" aria-hidden="true">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${dimension.score}%` }} />
                </div>
                <p className="mt-2 text-sm text-muted">{dimension.note}</p>
                {help ? <p className="sr-only">{help.help}</p> : null}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mt-10 grid gap-4 md:grid-cols-2" aria-labelledby="flags-heading">
        <h2 id="flags-heading" className="sr-only">
          Flags
        </h2>
        <FlagColumn title="Green flags" flags={analysis.greenFlags} tone="green" empty="No green-flag sentence cleared the quote check." />
        <FlagColumn title="Red flags" flags={analysis.redFlags} tone="red" empty="No red-flag sentence cleared the quote check." />
      </section>

      <section className="mt-10" aria-labelledby="compare-heading">
        <h2 id="compare-heading" className="font-display text-2xl">
          What changed
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <CompareCard title="Previous quarter" side={analysis.comparison.priorQuarter} ticker={company.ticker} />
          <CompareCard title="Same quarter last year" side={analysis.comparison.yearAgo} ticker={company.ticker} />
        </div>
      </section>

      <section className="mt-10" aria-labelledby="trend-heading">
        <h2 id="trend-heading" className="font-display text-2xl">
          Trend
        </h2>
        <div className="desk-card mt-4">
          <TrendChart analyses={company.analyses} />
        </div>
      </section>

      <section className="desk-card mt-10" aria-labelledby="source-heading">
        <h2 id="source-heading" className="text-xs tracking-wide text-accent uppercase">
          What was analyzed
        </h2>
        <p className="mt-2">{analysis.source.description}</p>
        <p className="mt-2 text-sm text-muted">
          Exhibits: {analysis.source.exhibits.join(", ")}. {analysis.source.analyzedCharCount.toLocaleString("en-US")}{" "}
          characters scored of {analysis.source.charCount.toLocaleString("en-US")} extracted. Guidance stance read by
          the rules: {analysis.guidanceStance}.
        </p>
        {analysis.source.preview ? <p className="quote mt-4 text-base">{analysis.source.preview}</p> : null}
        <p className="mt-4 flex flex-wrap gap-4 text-sm">
          <a className="jm-link" href={analysis.source.filingUrl}>
            Filing index
          </a>
          {analysis.source.exhibitUrls.map((url) => (
            <a key={url} className="jm-link" href={url}>
              Exhibit
            </a>
          ))}
        </p>
      </section>
      <Disclaimer />
    </>
  );
}

function FlagColumn({
  title,
  flags,
  tone,
  empty,
}: {
  title: string;
  flags: Analysis["greenFlags"];
  tone: "green" | "red";
  empty: string;
}) {
  return (
    <div>
      <h3 className="font-display text-xl">{title}</h3>
      {flags.length === 0 ? <p className="mt-3 text-sm text-muted">{empty}</p> : null}
      <ul className="mt-3 space-y-4">
        {flags.map((flag) => (
          <li key={flag.quote}>
            <p className="text-xs tracking-wide text-muted uppercase">{flag.title}</p>
            <blockquote className={tone === "red" ? "quote quote-risk mt-2" : "quote mt-2"}>{flag.quote}</blockquote>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CompareCard({
  title,
  side,
  ticker,
}: {
  title: string;
  side: Analysis["comparison"]["priorQuarter"];
  ticker: string;
}) {
  return (
    <article className="desk-card">
      <h3 className="text-xs tracking-wide text-accent uppercase">{title}</h3>
      {side ? (
        <>
          <p className="font-display mt-2 text-3xl">{signed(side.scoreDelta)}</p>
          <p className="text-sm text-muted">
            versus {side.periodLabel}, which scored {side.score}
          </p>
          <p className="mt-3 text-sm">{side.guidanceChange}</p>
          <p className="mt-2 text-sm text-muted">{side.languageChange}</p>
          <p className="mt-3 text-sm">
            <Link href={`/reports/${ticker}/${side.id.split(":")[1] ?? side.id}`} className="jm-link">
              Open that filing
            </Link>
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted">No earlier filing in the cached history matches this comparison.</p>
      )}
    </article>
  );
}
