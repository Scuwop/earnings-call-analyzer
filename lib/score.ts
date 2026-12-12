import { clipQuote, managementBody, quoteInText, sentencesOf } from "./html";
import { RUBRIC, clampScore, weightedScore, type DimensionKey } from "./rubric";
import type { Analysis, AiDraft, Flag, GuidanceStance } from "./schema";

const POSITIVE = [
  "record",
  "strong",
  "robust",
  "confident",
  "momentum",
  "accelerated",
  "pleased",
  "excellent",
  "resilient",
  "disciplined",
] as const;

const CAUTION = [
  "headwind",
  "headwinds",
  "uncertain",
  "uncertainty",
  "challenging",
  "pressure",
  "weakness",
  "difficult",
  "volatile",
  "cautious",
  "disappointed",
] as const;

const HEDGE =
  /\b(no assurance|subject to|may not|might not|cannot predict|headwind|headwinds|uncertain|uncertainty|macroeconomic|volatility|adverse|litigation|impairment)\b/i;

export type ScoreInput = {
  id: string;
  ticker: string;
  company: string;
  periodLabel: string;
  fiscalQuarter: number | null;
  fiscalYear: number | null;
  announcementDate: string;
  reportDate: string | null;
  accession: string;
  text: string;
  exhibits: string[];
  exhibitUrls: string[];
  filingUrl: string;
  xbrlRevenueChangePct?: number | null;
  ai?: AiDraft | null;
  model?: string | null;
};

export type ExtractedSignals = {
  guidanceStance: GuidanceStance;
  guidanceSentence: string | null;
  revenuePct: number | null;
  epsPct: number | null;
  toneWords: string[];
  cautionWords: string[];
  dividendUp: boolean;
  dividendCut: boolean;
  buyback: boolean;
  hedgeHits: number;
};

export function extractSignals(text: string): ExtractedSignals {
  const body = managementBody(text);
  const sentences = sentencesOf(body);
  const guidanceSentences = sentences.filter((sentence) =>
    /\b(guidance|outlook|forecast|we expect|we anticipate)\b/i.test(sentence),
  );
  const guidanceStance = stanceFrom(guidanceSentences.length ? guidanceSentences : sentences);
  const revenuePct = changeIn(sentences, /\b(net sales|total net revenue|total revenue|net revenue|revenues?)\b/i);
  const epsPct = changeIn(sentences, /\b(diluted earnings per share|diluted eps|earnings per share)\b/i);
  const blob = body.toLowerCase();
  return {
    guidanceStance,
    guidanceSentence: guidanceSentences[0] ?? null,
    revenuePct,
    epsPct,
    toneWords: POSITIVE.filter((word) => blob.includes(word)),
    cautionWords: CAUTION.filter((word) => blob.includes(word)),
    dividendUp: /dividend[^.]{0,80}(increas|rais|hik)/i.test(blob) || /(increas|rais|hik)[^.]{0,80}dividend/i.test(blob),
    dividendCut: /dividend[^.]{0,60}(suspend|reduc|cut|omit)/i.test(blob),
    buyback: /\b(repurchase|buyback|share repurchase)\b/i.test(blob),
    hedgeHits: sentences.filter((sentence) => HEDGE.test(sentence)).length,
  };
}

export function scoreFiling(input: ScoreInput): Analysis {
  const signals = extractSignals(input.text);
  const fallback = fallbackDimensions(input, signals);
  const useAi = Boolean(input.ai);
  const dimensions = RUBRIC.map((item) => {
    const fromAi = input.ai?.dimensions.find((dimension) => dimension.key === item.key);
    const fromFallback = fallback.find((dimension) => dimension.key === item.key);
    return {
      key: item.key,
      label: item.label,
      weight: item.weight,
      score: clampScore(fromAi ? fromAi.score : (fromFallback?.score ?? 50)),
      note: (fromAi?.note || fromFallback?.note || "No note.").slice(0, 500),
    };
  });
  const overallScore = weightedScore(dimensions);
  const body = managementBody(input.text);
  const greenFlags = cleanFlags(input.ai?.greenFlags ?? fallbackFlags(body, "green"), input.text);
  const redFlags = cleanFlags(input.ai?.redFlags ?? fallbackFlags(body, "red"), input.text);
  const analyzed = body.slice(0, 18_000);
  const preview = analyzed.replace(/\s+/g, " ").trim().slice(0, 280);

  return {
    version: 1,
    id: input.id,
    ticker: input.ticker,
    company: input.company,
    periodLabel: input.periodLabel,
    fiscalQuarter: input.fiscalQuarter,
    fiscalYear: input.fiscalYear,
    announcementDate: input.announcementDate,
    reportDate: input.reportDate,
    accession: input.accession,
    method: useAi ? "ai" : "deterministic-fallback",
    model: useAi ? (input.model ?? null) : null,
    overallScore,
    dimensions,
    summary: (useAi ? input.ai?.summary : undefined) || buildSummary(input, signals),
    guidanceSummary: (useAi ? input.ai?.guidanceSummary : undefined) || guidanceNote(signals),
    languageNotes: (useAi ? input.ai?.languageNotes : undefined) || languageNote(signals),
    guidanceStance: signals.guidanceStance,
    toneWords: signals.toneWords.slice(0, 12),
    cautionWords: signals.cautionWords.slice(0, 12),
    greenFlags: greenFlags.slice(0, 4),
    redFlags: redFlags.slice(0, 4),
    source: {
      kind: "sec-8k-exhibit",
      description:
        "SEC Form 8-K Item 2.02 exhibit: the earnings press release (EX-99.1) and prepared remarks when filed as another EX-99. Full call transcripts are not included.",
      exhibits: input.exhibits.length ? input.exhibits : ["EX-99.1"],
      exhibitUrls: input.exhibitUrls,
      filingUrl: input.filingUrl,
      charCount: input.text.length,
      analyzedCharCount: analyzed.length,
      preview,
    },
    comparison: { priorQuarter: null, yearAgo: null },
  };
}

function fallbackDimensions(input: ScoreInput, signals: ExtractedSignals) {
  const results = resultsScore(input, signals);
  const guidance = guidanceScore(signals);
  const tone = toneScore(signals);
  const risks = risksScore(signals);
  const capital = capitalScore(signals);
  const notes: Record<DimensionKey, { score: number; note: string }> = {
    guidanceDirection: guidance,
    toneAndConfidence: tone,
    resultsVsPrior: results,
    risksAndHedging: risks,
    capitalReturn: capital,
  };
  return RUBRIC.map((item) => ({
    key: item.key,
    score: notes[item.key].score,
    note: notes[item.key].note,
  }));
}

function resultsScore(input: ScoreInput, signals: ExtractedSignals): { score: number; note: string } {
  const { revenuePct, epsPct } = signals;
  let pct: number | null = null;
  let source = "the release";
  if (revenuePct != null && epsPct != null) pct = revenuePct * 0.7 + epsPct * 0.3;
  else if (revenuePct != null) pct = revenuePct;
  else if (epsPct != null) pct = epsPct;
  else if (input.xbrlRevenueChangePct != null) {
    pct = input.xbrlRevenueChangePct;
    source = "SEC companyfacts, because the release did not state a clean percent";
  }
  if (pct == null) {
    return {
      score: 50,
      note: "The release does not state a clear year-over-year revenue or EPS change, and companyfacts had no matching quarter.",
    };
  }
  const rounded = Math.round(pct * 10) / 10;
  const direction = rounded > 0 ? "up" : rounded < 0 ? "down" : "flat";
  const detail =
    revenuePct != null && epsPct != null
      ? `Revenue ${revenuePct > 0 ? "+" : ""}${revenuePct}% and EPS ${epsPct > 0 ? "+" : ""}${epsPct}% versus the prior-year period.`
      : `The stated change is ${rounded}% versus the prior-year period.`;
  return {
    score: clampScore(50 + pct * 2.2, 8, 96),
    note: `${detail} Results look ${direction} (${source}).`,
  };
}

function guidanceScore(signals: ExtractedSignals): { score: number; note: string } {
  const scores: Record<GuidanceStance, number> = {
    raised: 82,
    maintained: 62,
    unclear: 50,
    lowered: 30,
    withdrawn: 16,
  };
  const words: Record<GuidanceStance, string> = {
    raised: "Management raised the outlook.",
    maintained: "Management reaffirmed the outlook.",
    unclear: "The filing does not state a clear guidance change.",
    lowered: "Management lowered the outlook.",
    withdrawn: "Management withdrew guidance.",
  };
  return { score: scores[signals.guidanceStance], note: words[signals.guidanceStance] };
}

function toneScore(signals: ExtractedSignals): { score: number; note: string } {
  const pos = signals.toneWords.length;
  const neg = signals.cautionWords.length;
  return {
    score: clampScore(50 + (pos - neg) * 6, 12, 92),
    note: languageNote(signals),
  };
}

function risksScore(signals: ExtractedSignals): { score: number; note: string } {
  return {
    score: clampScore(82 - signals.hedgeHits * 7, 18, 90),
    note:
      signals.hedgeHits === 0
        ? "Outside the safe-harbor paragraph, the filing body has little hedging language."
        : `${signals.hedgeHits} sentence${signals.hedgeHits === 1 ? "" : "s"} in the body use hedging or unresolved-risk language. The standard forward-looking disclaimer is not counted.`,
  };
}

function capitalScore(signals: ExtractedSignals): { score: number; note: string } {
  let score = 46;
  const bits: string[] = [];
  if (signals.dividendUp) {
    score += 22;
    bits.push("the dividend was increased");
  } else if (signals.dividendCut) {
    score -= 28;
    bits.push("the dividend was reduced or suspended");
  }
  if (signals.buyback) {
    score += 12;
    bits.push("a share repurchase was discussed");
  }
  if (!bits.length) bits.push("dividends and buybacks are not discussed");
  return {
    score: clampScore(score, 10, 95),
    note: `Capital return: ${bits.join("; ")}.`,
  };
}

function stanceFrom(sentences: string[]): GuidanceStance {
  const blob = sentences.join(" ");
  if (/\b(withdraw|withdrew|withdrawn)\b[^.]{0,40}\b(guidance|outlook)\b/i.test(blob) ||
      /\b(guidance|outlook)\b[^.]{0,40}\b(withdrawn|withdrew)\b/i.test(blob)) {
    return "withdrawn";
  }
  let raised = 0;
  let lowered = 0;
  let held = 0;
  for (const sentence of sentences) {
    if (!/\b(guidance|outlook|forecast)\b/i.test(sentence)) continue;
    if (/\b(rais(?:e|ed|ing)|above the high end|ahead of)\b/i.test(sentence)) raised += 1;
    if (/\b(lower(?:ed|ing)?|reduc(?:e|ed|ing)|cut|below (?:the )?(?:prior|previous))\b/i.test(sentence)) lowered += 1;
    if (/\b(reaffirm(?:ed|s)?|maintain(?:ed|s)?|unchanged|reiterate(?:d|s)?)\b/i.test(sentence)) held += 1;
  }
  if (raised > lowered && raised > 0) return "raised";
  if (lowered > raised && lowered > 0) return "lowered";
  if (held > 0) return "maintained";
  return "unclear";
}

function changeIn(sentences: string[], topic: RegExp): number | null {
  for (const sentence of sentences) {
    if (!topic.test(sentence)) continue;
    const pct = signedPercent(sentence);
    if (pct != null && Math.abs(pct) <= 400) return pct;
  }
  return null;
}

export function signedPercent(sentence: string): number | null {
  const patterns: RegExp[] = [
    /\b(increased|grew|risen|rose|decreased|declined|fell)\b[^.]{0,70}?(\d+(?:\.\d+)?)\s*(?:percent|%)/i,
    /\b(up|down)\s+(?!to\b)(\d+(?:\.\d+)?)\s*(?:percent|%)/i,
    /\b(higher|lower)\s+by\s+(\d+(?:\.\d+)?)\s*(?:percent|%)/i,
    /(\d+(?:\.\d+)?)\s*(?:percent|%)\s*(increase|decrease|decline|growth|higher|lower)/i,
  ];
  for (const pattern of patterns) {
    const match = sentence.match(pattern);
    if (!match) continue;
    const numberToken = match.slice(1).find((part) => part && /^\d/.test(part));
    const word = match.slice(1).find((part) => part && /^[a-z]/i.test(part));
    if (!numberToken || !word) continue;
    const value = Number(numberToken);
    if (!Number.isFinite(value)) continue;
    const negative = /decreas|declin|fell|down|lower/.test(word.toLowerCase());
    return negative ? -value : value;
  }
  return null;
}

function languageNote(signals: ExtractedSignals): string {
  const confident = signals.toneWords.slice(0, 4).join(", ");
  const cautious = signals.cautionWords.slice(0, 4).join(", ");
  if (!confident && !cautious) return "The filing body does not lean on a clear set of confident or cautious words.";
  const parts = [];
  if (confident) parts.push(`Confident wording includes ${confident}.`);
  if (cautious) parts.push(`Cautious wording includes ${cautious}.`);
  return parts.join(" ");
}

function guidanceNote(signals: ExtractedSignals): string {
  if (signals.guidanceSentence) return clipQuote(signals.guidanceSentence);
  if (signals.guidanceStance === "unclear") return "No sentence in the filing clearly raises, reaffirms, or cuts guidance.";
  return `Guidance stance read from the filing: ${signals.guidanceStance}.`;
}

function buildSummary(input: ScoreInput, signals: ExtractedSignals): string {
  const parts = [`${input.company} filed its ${input.periodLabel} earnings release with the SEC.`];
  if (signals.revenuePct != null) {
    const direction = signals.revenuePct > 0 ? "up" : "down";
    parts.push(
      `The release says revenue was ${direction} ${Math.abs(signals.revenuePct)} percent versus the prior-year period.`,
    );
  } else if (input.xbrlRevenueChangePct != null) {
    const direction = input.xbrlRevenueChangePct > 0 ? "up" : "down";
    parts.push(
      `The release does not state a clean revenue percent. SEC companyfacts show revenue ${direction} ${Math.abs(input.xbrlRevenueChangePct).toFixed(1)} percent versus the comparable quarter.`,
    );
  } else {
    parts.push("The release does not state a clear year-over-year revenue percent.");
  }
  const stance: Record<GuidanceStance, string> = {
    raised: "Management raised guidance.",
    maintained: "Management reaffirmed guidance.",
    lowered: "Management lowered guidance.",
    withdrawn: "Management withdrew guidance.",
    unclear: "The filing does not make a clear guidance change.",
  };
  parts.push(stance[signals.guidanceStance]);
  if (signals.dividendUp || signals.buyback) {
    const actions = [
      signals.dividendUp ? "a higher dividend" : null,
      signals.buyback ? "share repurchases" : null,
    ].filter(Boolean);
    parts.push(`Capital return mentioned: ${actions.join(" and ")}.`);
  }
  return parts.join(" ");
}

function fallbackFlags(text: string, tone: "green" | "red"): Flag[] {
  const rules =
    tone === "green"
      ? [
          { title: "Guidance raised", test: /\b(rais(?:e|ed|ing))\b[^.]{0,40}\b(guidance|outlook)\b/i },
          { title: "Revenue growth", test: /\b(revenue|net sales)\b[^.]{0,80}\b(increased|grew|up)\b/i },
          { title: "Record result", test: /\brecord\b/i },
          { title: "Dividend increase", test: /\bdividend\b[^.]{0,80}\b(increas|rais)/i },
          { title: "Buyback", test: /\b(repurchase authorization|share repurchase|buyback)\b/i },
        ]
      : [
          { title: "Guidance cut", test: /\b(lower(?:ed|ing)?|reduc(?:e|ed|ing)|cut)\b[^.]{0,40}\b(guidance|outlook)\b/i },
          { title: "Weaker results", test: /\b(revenue|net sales|earnings per share)\b[^.]{0,80}\b(decreased|declined|down|fell)\b/i },
          { title: "Headwind", test: /\b(headwind|uncertain|uncertainty|challenging|subject to)\b/i },
          { title: "Dividend cut", test: /\bdividend\b[^.]{0,40}\b(suspend|reduc|cut)\b/i },
          { title: "Charge or impairment", test: /\b(impairment|restructuring charge|litigation)\b/i },
        ];
  const flags: Flag[] = [];
  for (const sentence of sentencesOf(text)) {
    for (const rule of rules) {
      if (!rule.test.test(sentence)) continue;
      const quote = clipQuote(sentence);
      if (quote.length < 20 || !quoteInText(text, quote)) continue;
      if (flags.some((flag) => flag.quote === quote)) continue;
      flags.push({ title: rule.title, quote });
      break;
    }
    if (flags.length === 4) break;
  }
  return flags;
}

function cleanFlags(flags: Flag[], text: string): Flag[] {
  const kept: Flag[] = [];
  for (const flag of flags) {
    const quote = flag.quote.replace(/\s+/g, " ").trim();
    if (quote.length < 20 || quote.length > 360) continue;
    if (!quoteInText(text, quote)) continue;
    if (kept.some((item) => item.quote === quote)) continue;
    kept.push({ title: flag.title.slice(0, 80), quote: quote.slice(0, 360) });
  }
  return kept;
}
