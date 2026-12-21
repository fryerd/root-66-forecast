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
    expect(s.rival.length - 1).toBe(200); // Tests
    expect(s.rival[200]).toBe(rootData.tendulkarRuns);
    expect(H.tendulkar.flatMap((t) => t[1]).filter(Boolean).length).toBe(329); // innings
  });
  it("Root's history plus played fixtures equals the site's career totals", () => {
    const s = buildSeries(H, played, []);
    expect(s.root[s.nowTests]).toBe(rootData.careerRuns);
    const innings = H.root.flatMap((t) => t[1]).filter(Boolean).length + fixtureData.filter((f) => f.played).reduce((n, f) => n + ((f as { battedInnings?: number }).battedInnings ?? 2), 0);
    expect(innings).toBe(rootData.innings);
  });
});

describe("rival: Kohli", () => {
  const k = buildSeries(H, played, Array(20).fill(102), "kohli");
  it("is his real career: 123 Tests, 210 innings, 9,230 runs, average 46.85", () => {
    expect(k.rival.length - 1).toBe(123);
    expect(k.rival[123]).toBe(9230);
    const inns = H.kohli.flatMap((t) => t[1]).filter((i): i is [number, number] => !!i);
    expect(inns.length).toBe(210);
    const notOut = inns.filter((i) => i[1] === 1).length;
    expect(Math.round((9230 / (inns.length - notOut)) * 100) / 100).toBe(46.85);
  });
  it("Root is already past him, so the whole forecast is drawn and the chart still fits", () => {
    const l = layout(k, 9230);
    expect(l.shown.length).toBe(k.forecast.length);
    expect(l.xMax).toBeGreaterThanOrEqual(k.nowTests + k.forecast.length);
    expect(readoutAt(k, k.nowTests).rivalDone).toBe(true);
    expect(readoutAt(k, k.nowTests).gap).toBeGreaterThan(0);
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
    expect(past.rivalDone).toBe(true);
    expect(past.rival).toBe(rootData.tendulkarRuns);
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
  it("round-trips the batsman, leaving Tendulkar out of the link and ignoring unknown names", () => {
    expect(encodeState(102, {}, "innings", "worm")).not.toContain("x=");
    expect(decodeState("#" + encodeState(102, {}, "innings", "worm", "kohli"), 102, "innings").rival).toBe("kohli");
    expect(decodeState("#r=102&x=nobody", 102, "innings").rival).toBe("tendulkar");
  });
});
