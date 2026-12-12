import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { ScorePill } from "@/components/ScorePill";
import { formatShortDate } from "@/lib/format";
import { allCompanies } from "@/lib/store";
import { SECTORS } from "@/lib/universe";
import { todayIso } from "@/lib/dates";

export const metadata: Metadata = { title: "Companies" };
export const revalidate = 86400;

type Search = { q?: string; sector?: string; banks?: string };

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().toLowerCase();
  const sector = SECTORS.includes(params.sector as (typeof SECTORS)[number]) ? (params.sector ?? "") : "";
  const banks = params.banks === "1";
  const today = todayIso();
  const companies = allCompanies().filter((company) => {
    if (sector && company.sector !== sector) return false;
    if (banks && !company.bank) return false;
    if (!query) return true;
    return company.ticker.toLowerCase().includes(query) || company.name.toLowerCase().includes(query);
  });

  return (
    <>
      <p className="text-sm font-medium tracking-wide text-accent">largest US listings and the major banks</p>
      <h1 className="font-display mt-3 text-4xl tracking-tight sm:text-5xl">Companies</h1>
      <p className="mt-4 max-w-2xl text-muted">
        Each company page is its quarter history: the score trend, the filings that were read, and
        the next estimated report.
      </p>
      <form className="mt-6 flex flex-wrap items-end gap-3" method="get">
        <label className="block text-sm">
          <span className="text-muted">Company</span>
          <input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Ticker or name"
            className="mt-1 block w-44 rounded-full border border-border bg-raised px-3 py-1.5"
          />
        </label>
        <label className="block text-sm">
          <span className="text-muted">Sector</span>
          <select
            name="sector"
            defaultValue={sector}
            className="mt-1 block rounded-full border border-border bg-raised px-3 py-1.5"
          >
            <option value="">All sectors</option>
            {SECTORS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-1.5 text-sm">
          <input type="checkbox" name="banks" value="1" defaultChecked={banks} />
          Banks only
        </label>
        <button type="submit" className="rounded-full bg-accent-fill px-4 py-1.5 text-sm text-on-accent">
          Filter
        </button>
      </form>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <caption className="sr-only">Company universe</caption>
          <thead className="text-xs tracking-wide text-muted uppercase">
            <tr>
              <th scope="col" className="py-2 font-medium">Company</th>
              <th scope="col" className="py-2 font-medium">Sector</th>
              <th scope="col" className="py-2 font-medium">Latest</th>
              <th scope="col" className="py-2 font-medium">Next</th>
              <th scope="col" className="py-2 text-right font-medium">Score</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((company) => {
              const latest = company.analyses[0];
              const next = company.events.find((event) => event.date >= today);
              return (
                <tr key={company.ticker} className="border-t border-border">
                  <th scope="row" className="py-3 font-medium">
                    <Link href={`/companies/${company.ticker}`} className="hover:text-accent">
                      {company.ticker}
                    </Link>
                    <span className="block font-normal text-muted">{company.name}</span>
                  </th>
                  <td className="py-3 text-muted">
                    {company.sector}
                    {company.bank ? " · Bank" : ""}
                  </td>
                  <td className="py-3 text-muted">{latest ? latest.periodLabel : "—"}</td>
                  <td className="py-3 text-muted">
                    {next ? (
                      <>
                        <time dateTime={next.date}>{formatShortDate(next.date)}</time>
                        {next.dateKind === "estimated" ? " est." : ""}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-3 text-right">
                    <ScorePill score={latest?.overallScore ?? null} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Disclaimer />
    </>
  );
}
