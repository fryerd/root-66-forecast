import { describe, expect, it } from "vitest";
import history from "../data/history.json";
import rootData from "../data/root.json";
import fixtureData from "../data/fixtures.json";
import { buildSeries, layout, passIndex, readoutAt, type History } from "./worm";
import { decodeState, encodeState } from "./projection";

const H = history as unknown as History;
const played = (fixtureData as { played?: boolean; actualRuns?: number }[]).filter((f) => f.played).map((f) => f.actualRuns ?? 0);

describe("worm data", () => {
  it("Tendulkar's history is his real career", () => {
    const s = buildSeries(H, played, []);
    expect(s.tend.length - 1).toBe(200); // Tests
    expect(s.tend[200]).toBe(rootData.tendulkarRuns);
    expect(H.tendulkar.flatMap((t) => t[1]).filter(Boolean).length).toBe(329); // innings
  });
  it("Root's history plus played fixtures equals the site's career totals", () => {
    const s = buildSeries(H, played, []);
    expect(s.root[s.nowTests]).toBe(rootData.careerRuns);
    const innings = H.root.flatMap((t) => t[1]).filter(Boolean).length + fixtureData.filter((f) => f.played).reduce((n, f) => n + ((f as { battedInnings?: number }).battedInnings ?? 2), 0);
    expect(innings).toBe(rootData.innings);
  });
});

describe("worm readout", () => {
  const s = buildSeries(H, played, [100, 100, 100]);
  it("uses actual runs up to now and the forecast after", () => {
    const now = readoutAt(s, s.nowTests);
    expect(now.isForecast).toBe(false);
    expect(now.root).toBe(rootData.careerRuns);
    const later = readoutAt(s, s.nowTests + 2);
    expect(later.isForecast).toBe(true);
    expect(later.root).toBe(rootData.careerRuns + 200);
  });
  it("holds Tendulkar at his career total after his last Test and clamps the range", () => {
    expect(readoutAt(s, 1).n).toBe(1);
    expect(readoutAt(s, 0).n).toBe(1);
    expect(readoutAt(s, 9999).n).toBe(s.nowTests + 3);
    const big = buildSeries(H, played, Array(60).fill(100));
    const past = readoutAt(big, 230);
    expect(past.tendulkarDone).toBe(true);
    expect(past.tendulkar).toBe(rootData.tendulkarRuns);
  });
  it("finds the passing Test and sizes the chart", () => {
    const f = buildSeries(H, played, Array(20).fill(102));
    const pi = passIndex(f, rootData.tendulkarRuns);
    expect(f.forecast[pi]).toBeGreaterThan(rootData.tendulkarRuns);
    expect(f.forecast[pi - 1]).toBeLessThanOrEqual(rootData.tendulkarRuns);
    const l = layout(f, rootData.tendulkarRuns);
    expect(l.xMax % 25).toBe(0);
    expect(l.yMax).toBeGreaterThanOrEqual(16500);
    expect(l.yMax).toBeGreaterThan(Math.max(...f.forecast)); // the hover dot stays on the chart
  });
});

describe("chart page in the link", () => {
  it("round-trips the view", () => {
    expect(decodeState("#" + encodeState(102, {}, "innings", "worm"), 102, "innings").view).toBe("worm");
    expect(decodeState("#" + encodeState(102, {}, "innings"), 102, "innings").view).toBe("main");
    expect(decodeState("", 102, "innings").view).toBe("main");
    expect(decodeState("#" + encodeState(102, {}, "innings", "past"), 102, "innings").view).toBe("past");
  });
});
