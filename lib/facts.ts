export type FactUnit = {
  end?: string;
  val?: number;
  fy?: number;
  fp?: string;
  form?: string;
  frame?: string;
};

export type CompanyFacts = {
  facts?: {
    "us-gaap"?: Record<
      string,
      {
        label?: string;
        units?: Record<string, FactUnit[]>;
      }
    >;
  };
};

export type RevenuePoint = {
  concept: string;
  end: string;
  fy: number | null;
  fp: string;
  val: number;
  form: string;
};

const REVENUE_CONCEPTS = [
  "RevenueFromContractWithCustomerExcludingAssessedTax",
  "Revenues",
  "SalesRevenueNet",
  "RevenueFromContractWithCustomerIncludingAssessedTax",
  "InterestAndDividendIncomeOperating",
  "RevenuesExcludingInterestAndDividends",
  "RegulatedAndUnregulatedOperatingRevenue",
];

export function extractQuarterlyRevenue(facts: CompanyFacts): RevenuePoint[] {
  const gaap = facts.facts?.["us-gaap"] ?? {};
  for (const concept of REVENUE_CONCEPTS) {
    const units = gaap[concept]?.units?.USD ?? [];
    const quarterly = units.filter(
      (unit) =>
        (unit.form === "10-Q" || unit.form === "10-K") &&
        typeof unit.val === "number" &&
        Boolean(unit.end) &&
        typeof unit.fp === "string" &&
        /^Q[1-4]$/.test(unit.fp),
    );
    const byPeriod = new Map<string, RevenuePoint>();
    for (const unit of quarterly) {
      if (!unit.end || typeof unit.val !== "number" || !unit.fp) continue;
      const key = `${unit.fy ?? unit.end}-${unit.fp}`;
      const point: RevenuePoint = {
        concept,
        end: unit.end,
        fy: typeof unit.fy === "number" ? unit.fy : null,
        fp: unit.fp,
        val: unit.val,
        form: unit.form ?? "",
      };
      const previous = byPeriod.get(key);
      if (!previous || point.end > previous.end) byPeriod.set(key, point);
    }
    const points = [...byPeriod.values()].sort((a, b) => a.end.localeCompare(b.end));
    if (points.length >= 4) return points.slice(-12);
  }
  return [];
}

export function yoyFromFacts(points: RevenuePoint[], reportDate: string | null): number | null {
  if (!reportDate || points.length < 2) return null;
  let best: RevenuePoint | null = null;
  let bestGap = 21;
  for (const point of points) {
    const gap = Math.abs(days(point.end, reportDate));
    if (gap < bestGap) {
      best = point;
      bestGap = gap;
    }
  }
  if (!best?.fy) return null;
  const prior = points.find((point) => point.fp === best.fp && point.fy === (best.fy ?? 0) - 1);
  if (!prior || prior.val === 0) return null;
  return ((best.val - prior.val) / Math.abs(prior.val)) * 100;
}

function days(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  if (!ay || !am || !ad || !by || !bm || !bd) return 999;
  const left = Date.UTC(ay, am - 1, ad);
  const right = Date.UTC(by, bm - 1, bd);
  return Math.round((left - right) / 86_400_000);
}
