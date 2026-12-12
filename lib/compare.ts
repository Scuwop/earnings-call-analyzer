import { daysBetween } from "./dates";
import type { Analysis, GuidanceStance } from "./schema";

type Comparable = Pick<
  Analysis,
  | "id"
  | "periodLabel"
  | "overallScore"
  | "announcementDate"
  | "reportDate"
  | "fiscalQuarter"
  | "fiscalYear"
  | "guidanceStance"
  | "toneWords"
  | "cautionWords"
  | "comparison"
>;

export function withComparisons<T extends Comparable>(items: T[]): T[] {
  const sorted = [...items].sort((a, b) => a.announcementDate.localeCompare(b.announcementDate));
  const decorated = sorted.map((item, index) => {
    const prior = index > 0 ? sorted[index - 1] : undefined;
    const yearAgo = findYearAgo(
      item,
      sorted.filter((other) => other.id !== item.id),
    );
    return {
      ...item,
      comparison: {
        priorQuarter: prior ? side(item, prior) : null,
        yearAgo: yearAgo ? side(item, yearAgo) : null,
      },
    };
  });
  return decorated.sort((a, b) => b.announcementDate.localeCompare(a.announcementDate));
}

function findYearAgo<T extends Comparable>(item: T, others: T[]): T | undefined {
  const quarter = item.fiscalQuarter;
  const year = item.fiscalYear;
  if (quarter && year) {
    const match = others.find(
      (other) => other.fiscalQuarter === quarter && other.fiscalYear === year - 1,
    );
    if (match) return match;
  }
  if (!item.reportDate) return undefined;
  return others.find((other) => {
    if (!other.reportDate) return false;
    const gap = daysBetween(other.reportDate, item.reportDate as string);
    return gap >= 320 && gap <= 410;
  });
}

function side(current: Comparable, other: Comparable) {
  return {
    id: other.id,
    periodLabel: other.periodLabel,
    score: other.overallScore,
    scoreDelta: clampDelta(current.overallScore - other.overallScore),
    guidanceChange: describeGuidanceChange(current.guidanceStance, other.guidanceStance),
    languageChange: describeLanguageChange(current, other),
  };
}

function clampDelta(value: number): number {
  return Math.max(-100, Math.min(100, value));
}

export function describeGuidanceChange(current: GuidanceStance, prior: GuidanceStance): string {
  if (current === prior) {
    return current === "unclear"
      ? "Guidance is still unclear in both filings."
      : `Guidance stance is unchanged (${label(current)}).`;
  }
  return `Guidance moved from ${label(prior)} to ${label(current)}.`;
}

export function describeLanguageChange(
  current: { toneWords: string[]; cautionWords: string[] },
  prior: { toneWords: string[]; cautionWords: string[] },
): string {
  const addedCaution = current.cautionWords.filter((word) => !prior.cautionWords.includes(word));
  const droppedCaution = prior.cautionWords.filter((word) => !current.cautionWords.includes(word));
  const addedTone = current.toneWords.filter((word) => !prior.toneWords.includes(word));
  const parts: string[] = [];
  if (addedCaution.length) parts.push(`New caution language: ${addedCaution.slice(0, 3).join(", ")}.`);
  if (droppedCaution.length) parts.push(`Caution language that dropped out: ${droppedCaution.slice(0, 3).join(", ")}.`);
  if (addedTone.length) parts.push(`New confident language: ${addedTone.slice(0, 3).join(", ")}.`);
  if (!parts.length) parts.push("The balance of confident and cautious wording is similar.");
  return parts.join(" ");
}

function label(stance: GuidanceStance): string {
  if (stance === "unclear") return "unclear";
  return stance;
}
