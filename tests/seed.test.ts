import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { rubricWeightTotal, weightedScore } from "../lib/rubric";
import { analysisSchema } from "../lib/schema";
import type { Bundle } from "../lib/model";

const bundle = JSON.parse(readFileSync(new URL("../data/seed/bundle.json", import.meta.url), "utf8")) as Bundle;
const BANKS = ["JPM", "GS", "MS", "BAC", "C", "WFC"];

describe("committed seed", () => {
  it("covers the large-cap universe and the major banks", () => {
    assert.ok(bundle.companies.length >= 50);
    for (const ticker of BANKS) {
      assert.ok(bundle.companies.some((company) => company.ticker === ticker && company.bank));
    }
    assert.equal(rubricWeightTotal(), 100);
  });

  it("stores schema-valid analyses with weighted scores and estimated future dates", () => {
    assert.ok(bundle.generatedAt);
    let analyses = 0;
    for (const company of bundle.companies) {
      assert.ok(company.analyses.length >= 2, company.ticker);
      for (const analysis of company.analyses) {
        const parsed = analysisSchema.parse(analysis);
        assert.equal(parsed.overallScore, weightedScore(parsed.dimensions));
        analyses += 1;
      }
      const estimates = company.events.filter((event) => event.dateKind === "estimated");
      assert.ok(estimates.length >= 1, company.ticker);
      for (const estimate of estimates) {
        assert.equal(estimate.score, null);
        assert.match(estimate.estimateNote ?? "", /Estimated/);
        assert.ok(estimate.date > (bundle.generatedAt ?? "").slice(0, 10));
      }
    }
    assert.ok(analyses >= 200);
    assert.ok(
      bundle.scoringMethod === "deterministic-fallback" || bundle.scoringMethod === "ai" || bundle.scoringMethod === "mixed",
    );
  });
});
