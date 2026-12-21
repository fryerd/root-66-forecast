import { describe, expect, it } from "vitest";
import history from "../data/history.json";
import rootData from "../data/root.json";
import fixtureData from "../data/fixtures.json";
import { buildPast, pageCount, pageRows, PER_PAGE } from "./past";
import type { HistoryTest } from "./worm";

const tests = buildPast(history.root as unknown as HistoryTest[], fixtureData as never);

describe("past fixtures", () => {
  it("ends on the site's career total, with Tests numbered from 1", () => {
    expect(tests[tests.length - 1].total).toBe(rootData.careerRuns);
    expect(tests.map((t) => t.n)).toEqual(tests.map((_, i) => i + 1));
  });
  it("puts Johannesburg last: 19 and 148 not out", () => {
    const last = tests[tests.length - 1];
    expect(last.venue).toBe("Johannesburg");
    expect(last.inn[0]).toEqual({ runs: 19, notOut: false });
    expect(last.inn[1]).toEqual({ runs: 148, notOut: true });
  });
  it("leaves a slot empty (null) when he did not bat, and counts only runs scored", () => {
    const dnb = tests.filter((t) => t.inn[0] === null || t.inn[1] === null);
    expect(dnb.length).toBeGreaterThan(0);
    for (const t of tests.slice(1)) {
      const prev = tests[t.n - 2];
      expect(t.total - prev.total).toBe((t.inn[0]?.runs ?? 0) + (t.inn[1]?.runs ?? 0));
    }
  });
  it("pages newest first, 10 at a time, down to Test 1", () => {
    const first = pageRows(tests, 0);
    expect(first).toHaveLength(PER_PAGE);
    expect(first[0].n).toBe(tests.length);
    expect(first[PER_PAGE - 1].n).toBe(tests.length - PER_PAGE + 1);
    const lastPage = pageRows(tests, pageCount(tests) - 1);
    expect(lastPage[lastPage.length - 1].n).toBe(1);
    expect(pageCount(tests)).toBe(Math.ceil(tests.length / PER_PAGE));
  });
});
