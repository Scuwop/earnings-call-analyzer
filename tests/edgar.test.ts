import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { earningsFilings, isEarningsItem, pickEarningExhibits, type FilingIndex, type SubmissionRecent } from "../lib/edgar";
import { extractQuarterlyRevenue, yoyFromFacts } from "../lib/facts";
import { htmlToText } from "../lib/html";

const recent = JSON.parse(readFileSync(new URL("./fixtures/submissions-recent.json", import.meta.url), "utf8")) as SubmissionRecent;
const index = JSON.parse(readFileSync(new URL("./fixtures/filing-index.json", import.meta.url), "utf8")) as FilingIndex;

describe("EDGAR parsing", () => {
  it("detects item 2.02 and ignores other 8-K items", () => {
    assert.equal(isEarningsItem("2.02,9.01"), true);
    assert.equal(isEarningsItem("5.02"), false);
    assert.equal(isEarningsItem("12.02"), false);
    assert.equal(isEarningsItem(""), false);
  });

  it("keeps earnings 8-Ks, prefers the original over an amendment, and drops other forms", () => {
    const filings = earningsFilings(recent, 10);
    assert.deepEqual(
      filings.map((filing) => filing.accessionNumber),
      ["0000320193-26-000024", "0000320193-26-000018"],
    );
    assert.equal(filings[1]?.form, "8-K");
  });

  it("picks the earnings release before prepared remarks and skips graphics", () => {
    const exhibits = pickEarningExhibits(index);
    assert.deepEqual(
      exhibits.map((exhibit) => exhibit.type),
      ["EX-99.1", "EX-99.2"],
    );
    assert.equal(exhibits[0]?.url, "https://www.sec.gov/example/release.htm");
  });

  it("turns exhibit HTML into text and strips the document wrapper", () => {
    const text = htmlToText(`<DOCUMENT><TYPE>EX-99.1</TYPE><TEXT><html><body>
      <p>Revenue increased 8 percent.</p><script>evil()</script>
      <p>Forward-looking statements may not come true.</p>
      </body></html></TEXT></DOCUMENT>`);
    assert.match(text, /Revenue increased 8 percent/);
    assert.equal(text.includes("evil"), false);
    assert.equal(text.includes("<p>"), false);
  });
});

describe("companyfacts", () => {
  it("reads quarterly revenue and a year-over-year change", () => {
    const points = extractQuarterlyRevenue({
      facts: {
        "us-gaap": {
          Revenues: {
            units: {
              USD: [
                { end: "2025-03-28", val: 90, fy: 2025, fp: "Q2", form: "10-Q" },
                { end: "2025-06-27", val: 95, fy: 2025, fp: "Q3", form: "10-Q" },
                { end: "2025-09-26", val: 100, fy: 2025, fp: "Q4", form: "10-K" },
                { end: "2026-09-26", val: 110, fy: 2026, fp: "Q4", form: "10-K" },
                { end: "2026-09-26", val: 999, fy: 2026, fp: "FY", form: "10-K" },
              ],
            },
          },
        },
      },
    });
    assert.equal(points.length, 4);
    const change = yoyFromFacts(points, "2026-09-27");
    assert.ok(change != null && Math.abs(change - 10) < 0.01);
  });
});
