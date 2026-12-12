export const DIMENSION_KEYS = [
  "guidanceDirection",
  "toneAndConfidence",
  "resultsVsPrior",
  "risksAndHedging",
  "capitalReturn",
] as const;

export type DimensionKey = (typeof DIMENSION_KEYS)[number];

export type RubricItem = {
  key: DimensionKey;
  label: string;
  weight: number;
  help: string;
};

export const RUBRIC: readonly RubricItem[] = [
  {
    key: "guidanceDirection",
    label: "Guidance direction",
    weight: 25,
    help: "Raised guidance scores higher. Reaffirmed is neutral. Lowered or withdrawn scores lower. No clear outlook stays at the midpoint.",
  },
  {
    key: "toneAndConfidence",
    label: "Tone and confidence",
    weight: 20,
    help: "Counts confident wording (record, strong, momentum) against cautious wording (headwind, uncertain, pressure) in the filing body.",
  },
  {
    key: "resultsVsPrior",
    label: "Results vs. prior period",
    weight: 25,
    help: "Uses the year-over-year revenue and EPS change management states. When the release has no clean percent, SEC companyfacts fills the gap and the note says so.",
  },
  {
    key: "risksAndHedging",
    label: "Risks and hedging",
    weight: 15,
    help: "A higher score means fewer unresolved risks and less hedging outside the standard safe-harbor paragraph. The legal boilerplate is excluded.",
  },
  {
    key: "capitalReturn",
    label: "Capital return",
    weight: 15,
    help: "Dividend increases and share repurchases raise the score. A cut or suspension lowers it. Silence sits near the midpoint.",
  },
];

export function rubricWeightTotal(): number {
  return RUBRIC.reduce((sum, item) => sum + item.weight, 0);
}

export function clampScore(value: number, min = 0, max = 100): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function weightedScore(dimensions: Array<{ key: DimensionKey | string; score: number }>): number {
  let total = 0;
  for (const item of RUBRIC) {
    const found = dimensions.find((dimension) => dimension.key === item.key);
    if (!found) throw new Error(`Missing rubric dimension: ${item.key}`);
    total += clampScore(found.score) * item.weight;
  }
  return Math.round(total / rubricWeightTotal());
}

export function scoreBand(score: number): "high" | "mid" | "low" {
  if (score >= 67) return "high";
  if (score >= 48) return "mid";
  return "low";
}
