import Link from "next/link";
import { monthMatrix } from "@/lib/dates";
import { formatMonth, formatShortDate } from "@/lib/format";
import type { CalendarEvent } from "@/lib/model";
import { SECTORS } from "@/lib/universe";
import { ScorePill } from "./ScorePill";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarBoard({
  view,
  year,
  month,
  events,
  query,
  sector,
  banks,
}: {
  view: "month" | "year";
  year: number;
  month: number;
  events: CalendarEvent[];
  query: string;
  sector: string;
  banks: boolean;
}) {
  const monthParam = `${year}-${String(month).padStart(2, "0")}`;
  const prev = shift(year, month, -1);
  const next = shift(year, month, 1);

  return (
    <div>
      <form className="mt-6 flex flex-wrap items-end gap-3" method="get" role="search">
        <input type="hidden" name="view" value={view} />
        <input type="hidden" name="month" value={monthParam} />
        <label className="block text-sm">
          <span className="text-muted">Company</span>
          <input
            name="q"
            defaultValue={query}
            placeholder="Ticker or name"
            className="mt-1 block w-40 rounded-full border border-border bg-raised px-3 py-1.5"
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

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 text-sm" role="group" aria-label="Calendar view">
          <ViewLink active={view === "month"} href={href({ view: "month", month: monthParam, query, sector, banks })}>
            Month
          </ViewLink>
          <ViewLink active={view === "year"} href={href({ view: "year", month: monthParam, query, sector, banks })}>
            Year
          </ViewLink>
        </div>
        {view === "month" ? (
          <div className="flex items-center gap-3">
            <Link className="jm-link text-sm" href={href({ view, month: prev, query, sector, banks })}>
              Previous
            </Link>
            <h2 className="font-display text-2xl">{formatMonth(year, month)}</h2>
            <Link className="jm-link text-sm" href={href({ view, month: next, query, sector, banks })}>
              Next
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Link className="jm-link text-sm" href={href({ view, month: `${year - 1}-01`, query, sector, banks })}>
              Previous
            </Link>
            <h2 className="font-display text-2xl">{year}</h2>
            <Link className="jm-link text-sm" href={href({ view, month: `${year + 1}-01`, query, sector, banks })}>
              Next
            </Link>
          </div>
        )}
      </div>

      {view === "month" ? (
        <MonthView year={year} month={month} events={events} />
      ) : (
        <YearView year={year} events={events} query={query} sector={sector} banks={banks} />
      )}
    </div>
  );
}

function MonthView({ year, month, events }: { year: number; month: number; events: CalendarEvent[] }) {
  const weeks = monthMatrix(year, month);
  const byDay = groupByDate(events);
  return (
    <>
      <ol className="mt-6 space-y-3 md:hidden">
        {events.length === 0 ? (
          <li className="text-muted">No reports match this month.</li>
        ) : (
          events.map((event) => (
            <li key={event.id}>
              <EventRow event={event} />
            </li>
          ))
        )}
      </ol>
      <div className="mt-6 hidden md:block">
        <div className="grid grid-cols-7 gap-2 text-xs tracking-wide text-muted uppercase">
          {WEEKDAYS.map((day) => (
            <div key={day} className="px-1">
              {day}
            </div>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-7 gap-2" role="grid" aria-label="Month">
          {weeks.flat().map((day, index) => (
            <div
              key={day ?? `empty-${index}`}
              role="gridcell"
              className="min-h-28 rounded-2xl border border-border bg-raised p-2"
            >
              {day ? (
                <>
                  <p className="text-xs text-muted">{Number(day.slice(-2))}</p>
                  <ul className="mt-1 space-y-1">
                    {(byDay.get(day) ?? []).map((event) => (
                      <li key={event.id}>
                        <EventChip event={event} />
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function YearView({
  year,
  events,
  query,
  sector,
  banks,
}: {
  year: number;
  events: CalendarEvent[];
  query: string;
  sector: string;
  banks: boolean;
}) {
  const months = Array.from({ length: 12 }, (_, index) => index + 1);
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {months.map((item) => {
        const key = `${year}-${String(item).padStart(2, "0")}`;
        const monthEvents = events.filter((event) => event.date.startsWith(key));
        return (
          <section key={key} className="desk-card" aria-labelledby={`m-${key}`}>
            <div className="flex items-baseline justify-between gap-2">
              <h3 id={`m-${key}`} className="font-display text-xl">
                <Link className="hover:text-accent" href={href({ view: "month", month: key, query, sector, banks })}>
                  {formatMonth(year, item).replace(` ${year}`, "")}
                </Link>
              </h3>
              <p className="text-sm text-muted">{monthEvents.length}</p>
            </div>
            <ul className="mt-3 space-y-2">
              {monthEvents.length === 0 ? <li className="text-sm text-muted">Quiet</li> : null}
              {monthEvents.slice(0, 6).map((event) => (
                <li key={event.id}>
                  <EventChip event={event} />
                </li>
              ))}
              {monthEvents.length > 6 ? (
                <li className="text-sm text-muted">{monthEvents.length - 6} more</li>
              ) : null}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function EventRow({ event }: { event: CalendarEvent }) {
  return (
    <article className="desk-card flex items-center justify-between gap-3">
      <div>
        <p className="text-xs text-muted">
          <time dateTime={event.date}>{formatShortDate(event.date)}</time>
          {event.dateKind === "estimated" ? " · Estimated" : ""}
        </p>
        <p className="mt-1">
          <Link href={eventHref(event)} className="font-medium hover:text-accent">
            {event.ticker}
          </Link>
          <span className="text-muted"> · {event.company}</span>
        </p>
        <p className="text-sm text-muted">{event.periodLabel}</p>
      </div>
      <ScorePill score={event.score} />
    </article>
  );
}

function EventChip({ event }: { event: CalendarEvent }) {
  return (
    <Link href={eventHref(event)} className="block text-sm leading-tight hover:text-accent">
      <span className="font-medium">{event.ticker}</span>
      {event.dateKind === "estimated" ? <span className="text-muted"> est.</span> : null}
      {event.score != null ? <span className="text-muted"> {event.score}</span> : null}
    </Link>
  );
}

function eventHref(event: CalendarEvent): string {
  if (event.accession) return `/reports/${event.ticker}/${event.accession}`;
  return `/companies/${event.ticker}`;
}

function groupByDate(events: CalendarEvent[]): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const list = map.get(event.date) ?? [];
    list.push(event);
    map.set(event.date, list);
  }
  return map;
}

function shift(year: number, month: number, delta: number): string {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function href(input: { view: string; month: string; query: string; sector: string; banks: boolean }): string {
  const params = new URLSearchParams();
  params.set("view", input.view);
  params.set("month", input.month);
  if (input.query) params.set("q", input.query);
  if (input.sector) params.set("sector", input.sector);
  if (input.banks) params.set("banks", "1");
  return `/calendar?${params.toString()}`;
}

function ViewLink({ href: to, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <Link
      href={to}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-3 py-1 ${active ? "border-accent text-fg" : "border-border text-muted"}`}
    >
      {children}
    </Link>
  );
}
