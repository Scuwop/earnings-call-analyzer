import type { Metadata } from "next";
import { CalendarBoard } from "@/components/CalendarBoard";
import { Disclaimer } from "@/components/Disclaimer";
import { monthKey, parseMonthKey, todayIso } from "@/lib/dates";
import { allEvents } from "@/lib/store";
import { SECTORS } from "@/lib/universe";

export const metadata: Metadata = { title: "Calendar" };
export const revalidate = 86400;

type Search = {
  view?: string;
  month?: string;
  q?: string;
  sector?: string;
  banks?: string;
};

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const today = todayIso();
  const fallback = today.slice(0, 7);
  const { year, month } = parseMonthKey(params.month, fallback);
  const view = params.view === "year" ? "year" : "month";
  const query = (params.q ?? "").trim();
  const sector = SECTORS.includes(params.sector as (typeof SECTORS)[number]) ? (params.sector ?? "") : "";
  const banks = params.banks === "1";
  const prefix = view === "year" ? `${year}-` : monthKey(year, month);
  const needle = query.toLowerCase();
  const events = allEvents().filter((event) => {
    if (!event.date.startsWith(prefix)) return false;
    if (sector && event.sector !== sector) return false;
    if (banks && !event.bank) return false;
    if (!needle) return true;
    return event.ticker.toLowerCase().includes(needle) || event.company.toLowerCase().includes(needle);
  });

  return (
    <>
      <p className="text-sm font-medium tracking-wide text-accent">reported dates from EDGAR · future dates estimated</p>
      <h1 className="font-display mt-3 text-4xl tracking-tight sm:text-5xl">Earnings calendar</h1>
      <p className="mt-4 max-w-2xl text-muted">
        Past dates are the filing dates of Form 8-K Item 2.02. Upcoming dates are labeled estimated
        because they are projected from each company&apos;s own reporting cadence, not taken from a
        company announcement.
      </p>
      <CalendarBoard view={view} year={year} month={month} events={events} query={query} sector={sector} banks={banks} />
      <Disclaimer />
    </>
  );
}
