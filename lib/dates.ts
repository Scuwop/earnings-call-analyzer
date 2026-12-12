export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) throw new Error(`Bad date: ${iso}`);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatIsoDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return formatIsoDate(date);
}

export function daysBetween(earlier: string, later: string): number {
  const ms = parseIsoDate(later).getTime() - parseIsoDate(earlier).getTime();
  return Math.round(ms / 86_400_000);
}

export function utcWeekday(iso: string): number {
  return parseIsoDate(iso).getUTCDay();
}

export function todayIso(now = new Date()): string {
  return formatIsoDate(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())));
}

/** Move to the nearest date with the target weekday, at most 3 days away. */
export function snapToWeekday(iso: string, weekday: number): string {
  const current = utcWeekday(iso);
  let delta = weekday - current;
  if (delta > 3) delta -= 7;
  if (delta < -3) delta += 7;
  if (Math.abs(delta) > 3) return iso;
  return addDays(iso, delta);
}

export function median(values: number[]): number {
  if (values.length === 0) return 91;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    const left = sorted[mid - 1] ?? 91;
    const right = sorted[mid] ?? left;
    return Math.round((left + right) / 2);
  }
  return sorted[mid] ?? 91;
}

export type CadenceEstimate = {
  date: string;
  medianGapDays: number;
  sampleSize: number;
  stepsAhead: number;
};

/**
 * Project future announcement dates from the historical gap between Item 2.02 filings.
 * Results are always after `today` and after the latest actual date, and are estimates.
 */
export function estimateUpcoming(
  announcementDates: string[],
  options?: { count?: number; today?: string },
): CadenceEstimate[] {
  const count = options?.count ?? 4;
  const today = options?.today ?? "1970-01-01";
  const unique = [...new Set(announcementDates.filter(Boolean))].sort();
  if (unique.length === 0 || count <= 0) return [];

  const gaps: number[] = [];
  for (let index = 1; index < unique.length; index += 1) {
    const previous = unique[index - 1];
    const current = unique[index];
    if (!previous || !current) continue;
    const gap = daysBetween(previous, current);
    if (gap >= 45 && gap <= 140) gaps.push(gap);
  }
  const medianGap = median(gaps);
  const last = unique[unique.length - 1];
  if (!last) return [];
  const weekday = utcWeekday(last);
  const estimates: CadenceEstimate[] = [];
  let cursor = last;
  let guard = 0;
  while (estimates.length < count && guard < 24) {
    guard += 1;
    cursor = snapToWeekday(addDays(cursor, medianGap), weekday);
    if (cursor <= today || cursor <= last) continue;
    if (estimates.some((item) => item.date === cursor)) {
      cursor = addDays(cursor, 7);
      continue;
    }
    estimates.push({
      date: cursor,
      medianGapDays: medianGap,
      sampleSize: unique.length,
      stepsAhead: estimates.length + 1,
    });
  }
  return estimates;
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

/** Sunday-start month grid. Cells are ISO dates or null. */
export function monthMatrix(year: number, month: number): Array<Array<string | null>> {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<string | null> = [];
  for (let index = 0; index < firstWeekday; index += 1) cells.push(null);
  for (let day = 1; day <= days; day += 1) {
    cells.push(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: Array<Array<string | null>> = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  return weeks;
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function parseMonthKey(value: string | undefined, fallback: string): { year: number; month: number } {
  const source = value && /^\d{4}-\d{2}$/.test(value) ? value : fallback;
  const [year, month] = source.split("-").map(Number);
  if (!year || !month || month < 1 || month > 12) {
    const [fy, fm] = fallback.split("-").map(Number);
    return { year: fy ?? 2026, month: fm ?? 1 };
  }
  return { year, month };
}

const QUARTER_WORDS: Record<string, 1 | 2 | 3 | 4> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  "1st": 1,
  "2nd": 2,
  "3rd": 3,
  "4th": 4,
};

export type FiscalPeriod = {
  fiscalQuarter: 1 | 2 | 3 | 4 | null;
  fiscalYear: number | null;
  periodLabel: string;
};

export function parseFiscalPeriod(text: string, reportDate: string | null): FiscalPeriod {
  const head = text.slice(0, 4000);
  const fiscalFirst = head.match(
    /\bfiscal(?:\s+year)?\s+(\d{4})\s+(first|second|third|fourth|1st|2nd|3rd|4th)\s+quarter\b/i,
  );
  if (fiscalFirst?.[1] && fiscalFirst[2]) {
    const quarter = QUARTER_WORDS[fiscalFirst[2].toLowerCase()];
    const year = Number(fiscalFirst[1]);
    if (quarter && year) return { fiscalQuarter: quarter, fiscalYear: year, periodLabel: `Q${quarter} FY${year}` };
  }
  const worded = head.match(
    /\b(first|second|third|fourth|1st|2nd|3rd|4th)\s+quarter\b(?:\s+of)?(?:\s+fiscal)?(?:\s+year)?\s+(\d{4})/i,
  );
  if (worded?.[1] && worded[2]) {
    const quarter = QUARTER_WORDS[worded[1].toLowerCase()];
    const year = Number(worded[2]);
    if (quarter && year) return { fiscalQuarter: quarter, fiscalYear: year, periodLabel: `Q${quarter} FY${year}` };
  }
  const compact = head.match(/\bQ([1-4])\s*(?:FY\s*)?(\d{4})\b/i);
  if (compact?.[1] && compact[2]) {
    const quarter = Number(compact[1]) as 1 | 2 | 3 | 4;
    const year = Number(compact[2]);
    return { fiscalQuarter: quarter, fiscalYear: year, periodLabel: `Q${quarter} FY${year}` };
  }
  if (reportDate && /^\d{4}-\d{2}-\d{2}$/.test(reportDate)) {
    const [year, month] = reportDate.split("-").map(Number);
    if (year && month) {
      const quarter = Math.ceil(month / 3) as 1 | 2 | 3 | 4;
      return { fiscalQuarter: quarter, fiscalYear: year, periodLabel: `Q${quarter} ${year}` };
    }
  }
  return { fiscalQuarter: null, fiscalYear: null, periodLabel: "Quarter" };
}

export function advanceFiscalPeriod(
  quarter: number | null,
  year: number | null,
  steps: number,
): FiscalPeriod {
  if (!quarter || !year || quarter < 1 || quarter > 4) {
    return { fiscalQuarter: null, fiscalYear: null, periodLabel: "Estimated report" };
  }
  let nextQuarter = quarter;
  let nextYear = year;
  for (let step = 0; step < steps; step += 1) {
    nextQuarter += 1;
    if (nextQuarter === 5) {
      nextQuarter = 1;
      nextYear += 1;
    }
  }
  const fiscalQuarter = nextQuarter as 1 | 2 | 3 | 4;
  return {
    fiscalQuarter,
    fiscalYear: nextYear,
    periodLabel: `Q${fiscalQuarter} FY${nextYear} (estimated)`,
  };
}
