import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDays,
  advanceFiscalPeriod,
  daysBetween,
  estimateUpcoming,
  monthMatrix,
  parseFiscalPeriod,
  snapToWeekday,
  utcWeekday,
} from "../lib/dates";

describe("earnings date logic", () => {
  it("measures gaps in UTC days", () => {
    assert.equal(daysBetween("2025-01-30", "2025-05-01"), 91);
    assert.equal(addDays("2025-10-30", 91), "2026-01-29");
  });

  it("snaps an estimate onto the weekday the company usually reports", () => {
    const thursday = "2025-10-30";
    assert.equal(utcWeekday(thursday), 4);
    assert.equal(snapToWeekday("2026-01-30", 4), "2026-01-29");
    assert.equal(utcWeekday(snapToWeekday("2026-01-30", 4)), 4);
  });

  it("projects future dates from the median cadence and never labels a past day as upcoming", () => {
    const history = ["2025-01-30", "2025-05-01", "2025-07-31", "2025-10-30"];
    const estimates = estimateUpcoming(history, { count: 4, today: "2025-12-01" });
    assert.equal(estimates.length, 4);
    assert.equal(estimates[0]?.date, "2026-01-29");
    assert.equal(estimates[0]?.medianGapDays, 91);
    for (const estimate of estimates) {
      assert.ok(estimate.date > "2025-12-01");
      assert.ok(estimate.date > "2025-10-30");
      assert.equal(utcWeekday(estimate.date), utcWeekday("2025-10-30"));
    }
    const gaps = estimates.slice(1).map((estimate, index) => daysBetween(estimates[index]?.date ?? "", estimate.date));
    for (const gap of gaps) assert.ok(gap >= 84 && gap <= 98);
  });

  it("skips a projected date that has already passed", () => {
    const estimates = estimateUpcoming(["2024-02-01", "2024-05-02", "2024-08-01"], {
      count: 1,
      today: "2026-01-15",
    });
    assert.equal(estimates.length, 1);
    assert.ok((estimates[0]?.date ?? "") > "2026-01-15");
  });

  it("reads the fiscal period from the release and can step a quarter ahead", () => {
    const period = parseFiscalPeriod(
      "Apple announced results for its fiscal 2026 fourth quarter ended September 26, 2026.",
      "2026-09-26",
    );
    assert.equal(period.periodLabel, "Q4 FY2026");
    assert.equal(advanceFiscalPeriod(period.fiscalQuarter, period.fiscalYear, 1).periodLabel, "Q1 FY2027 (estimated)");
    assert.equal(advanceFiscalPeriod(4, 2026, 2).periodLabel, "Q2 FY2027 (estimated)");
  });

  it("builds a Sunday-start month grid", () => {
    const weeks = monthMatrix(2026, 2);
    assert.equal(weeks[0]?.[0], "2026-02-01");
    assert.equal(weeks.flat().filter(Boolean).length, 28);
  });
});
