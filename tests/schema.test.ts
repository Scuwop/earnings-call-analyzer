import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { withComparisons } from "../lib/compare";
import { rubricWeightTotal, weightedScore } from "../lib/rubric";
import { analysisSchema } from "../lib/schema";
import { scoreFiling } from "../lib/score";

const STRONG = `Northwind today announced financial results for its fiscal 2026 fourth quarter ended September 26, 2026.
The Company posted quarterly revenue of $102.5 billion, up 8 percent year over year.
Diluted earnings per share were $1.85, up 12 percent versus the prior-year period.
We are raising our guidance for the December quarter.
The board approved a 4 percent increase in the dividend and an additional share repurchase authorization.
Services revenue reached a new record, and management remains confident in the pipeline.
We see headwinds from foreign exchange. Results may be subject to supply constraints.`;

const WEAK = `Northwind announced results for its fiscal 2025 fourth quarter ended September 27, 2025.
Quarterly revenue decreased 6 percent year over year.
Diluted earnings per share declined 9 percent.
We are lowering our guidance for the next quarter because of uncertain demand.
The board cut the dividend. There was an impairment charge tied to a product line.
Management described a challenging consumer and further headwinds in Europe.`;

function score(text: string, date: string, id: string, year: number) {
  return scoreFiling({
    id,
    ticker: "TEST",
    company: "Northwind",
    periodLabel: `Q4 FY${year}`,
    fiscalQuarter: 4,
    fiscalYear: year,
    announcementDate: date,
    reportDate: `${year}-09-26`,
    accession: id.split(":")[1] ?? id,
    text,
    exhibits: ["EX-99.1"],
    exhibitUrls: ["https://www.sec.gov/example/release.htm"],
    filingUrl: "https://www.sec.gov/example/index.html",
  });
}

describe("rubric", () => {
  it("weights sum to 100", () => {
    assert.equal(rubricWeightTotal(), 100);
  });

  it("weights a perfect guidance score as 25 when everything else is zero", () => {
    const scoreValue = weightedScore([
      { key: "guidanceDirection", score: 100 },
      { key: "toneAndConfidence", score: 0 },
      { key: "resultsVsPrior", score: 0 },
      { key: "risksAndHedging", score: 0 },
      { key: "capitalReturn", score: 0 },
    ]);
    assert.equal(scoreValue, 25);
  });
});

describe("analysis schema", () => {
  it("accepts a fallback analysis and rejects an out-of-range score", () => {
    const analysis = score(STRONG, "2026-10-30", "TEST:0001-26-000001", 2026);
    assert.equal(analysisSchema.parse(analysis).overallScore, analysis.overallScore);
    assert.equal(analysis.overallScore, weightedScore(analysis.dimensions));
    const broken = { ...analysis, overallScore: 140 };
    assert.equal(analysisSchema.safeParse(broken).success, false);
  });

  it("keeps quoted evidence inside the filing text", () => {
    const analysis = score(STRONG, "2026-10-30", "TEST:0001-26-000001", 2026);
    assert.ok(analysis.greenFlags.length >= 1);
    assert.ok(analysis.redFlags.length >= 1);
    for (const flag of [...analysis.greenFlags, ...analysis.redFlags]) {
      assert.ok(STRONG.replace(/\s+/g, " ").includes(flag.quote.replace(/\s+/g, " ")));
    }
  });

  it("scores a raised, growing release above a cut, shrinking release", () => {
    const strong = score(STRONG, "2026-10-30", "TEST:0001-26-000024", 2026);
    const weak = score(WEAK, "2025-10-30", "TEST:0001-25-000018", 2025);
    assert.equal(strong.guidanceStance, "raised");
    assert.equal(weak.guidanceStance, "lowered");
    assert.ok(strong.overallScore > weak.overallScore);
    assert.equal(strong.method, "deterministic-fallback");
    assert.equal(strong.model, null);
    const compared = withComparisons([weak, strong]);
    const latest = compared[0];
    assert.ok(latest);
    assert.equal(latest.comparison.yearAgo?.scoreDelta, strong.overallScore - weak.overallScore);
    assert.match(latest.comparison.yearAgo?.guidanceChange ?? "", /lowered to raised/);
  });
});
