import { describe, expect, it } from "vitest";
import history from "../data/history.json";
import rootData from "../data/root.json";
import live from "../data/live.json";
import fixtureData from "../data/fixtures.json";
import { AVG_FROM, avgLayout, avgReadoutAt, buildAverageSeries, buildSeries, buildStrikeSeries, cumulativeAverage, cumulativeStrikeRate, fixtureInns, layout, passIndex, readoutAt, rowInns, withLive, type History } from "./worm";
import { decodeState, encodeState } from "./projection";

const fxPlayed = (fixtureData as unknown as Parameters<typeof fixtureInns>[0][] & { played?: boolean }[]).filter((f) => (f as { played?: boolean }).played);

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

describe("rivals still playing: Brook, Smith, Williamson", () => {
  const total = (k: string) => H[k].reduce((n, t) => n + t[1].reduce((m, i) => m + (i ? i[0] : 0), 0), 0);
  it("have the Cricsheet history we checked: Tests and runs", () => {
    expect([H.brook.length, total("brook")]).toEqual([42, 3619]);
    expect([H.smith.length, total("smith")]).toEqual([129, 11178]);
    expect([H.williamson.length, total("williamson")]).toEqual([110, 9515]);
  });
  it("add live Tests after the history, once, and let Cricsheet win when it catches up", () => {
    const joburg: [string, [number, number][], string, string, string] = ["2027-01-03", [[0, 0], [9, 0]], "South Africa", "Cape Town", "m1"];
    const merged = withLive(H, { brook: [joburg], skipped: { x: ["y"] } });
    expect(merged.brook.length).toBe(43);
    expect(merged.brook[42][3]).toBe("Cape Town");
    expect(merged.root).toBe(H.root); // untouched
    const caughtUp = withLive(merged, { brook: [joburg] });
    expect(caughtUp.brook.length).toBe(43); // no duplicate
  });
  it("the live file in the repo only ever extends a player's history", () => {
    const m = withLive(H, live);
    for (const k of ["brook", "smith", "williamson"]) expect(m[k].length).toBeGreaterThanOrEqual(H[k].length);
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

describe("career batting average", () => {
  it("is runs ÷ (innings − not outs), skipping innings he did not bat in", () => {
    expect(cumulativeAverage([[[50, 0], [30, 1]], [[20, 0], null]])).toEqual([null, 80 / 1, 100 / 2]);
    expect(cumulativeAverage([[[10, 1]]])).toEqual([null, null]); // not out in his only innings: no average yet
  });
  it("matches the real career averages", () => {
    const t = buildAverageSeries(H, [], [], "tendulkar");
    expect(t.rival[200]).toBeCloseTo(15921 / (329 - 33), 6); // 53.79
    expect(buildAverageSeries(H, [], [], "kohli").rival[123]).toBeCloseTo(46.85, 2);
    expect(t.root.length - 1).toBe(H.root.length);
  });
  it("Root's average after the played Tests matches the site's career figures", () => {
    const a = buildAverageSeries(H, fxPlayed.map(fixtureInns), [], "tendulkar");
    const now = a.root.length - 1;
    expect(a.root[now]).toBeCloseTo((rootData.careerRuns) / (rootData.innings - rootData.notOuts), 6);
  });
  it("forecast carries on from Root's last Test and reads from Test 10 on", () => {
    const a = buildAverageSeries(H, fxPlayed.map(fixtureInns), Array(5).fill(rowInns([51, 51], [false, false])), "tendulkar");
    expect(a.forecast.length).toBe(5);
    const last = a.root[a.root.length - 1] as number;
    expect(Math.abs((a.forecast[0] as number) - last)).toBeLessThan(0.5);
    expect(avgReadoutAt(a, 1).n).toBe(AVG_FROM); // below Test 10 snaps to Test 10
    expect(avgReadoutAt(a, 9999).isForecast).toBe(true);
  });
  it("fits the axis to Test 10 onwards, in steps of 5, and encloses every drawn value", () => {
    const a = buildAverageSeries(H, fxPlayed.map(fixtureInns), Array(5).fill(rowInns([51, 51], [false, false])), "tendulkar");
    const l = avgLayout(a, 5);
    expect(l.yMin % 5).toBe(0);
    expect(l.yMax).toBeGreaterThan(l.yMin);
    for (const v of [...a.rival.slice(AVG_FROM), ...a.root.slice(AVG_FROM), ...a.forecast]) {
      expect(v as number).toBeGreaterThanOrEqual(l.yMin);
      expect(v as number).toBeLessThanOrEqual(l.yMax);
    }
  });
  it("is remembered in the link (c=a) and defaults to runs", () => {
    expect(encodeState(100, {}, "innings", "worm", "tendulkar", "avg")).toContain("&c=a");
    expect(encodeState(100, {}, "innings", "worm", "tendulkar")).not.toContain("c=");
    expect(decodeState("#r=100&v=w&c=a", 100).metric).toBe("avg");
    expect(decodeState("#r=100&v=w", 100).metric).toBe("runs");
  });
});

describe("career strike rate", () => {
  it("is runs per 100 balls, skipping innings without a balls figure", () => {
    expect(cumulativeStrikeRate([[[50, 0, 100], [30, 1, 60]], [[20, 0], null]])).toEqual([null, 50, 50]);
    expect(cumulativeStrikeRate([[[10, 0]]])).toEqual([null, null]);
  });
  it("matches the real career strike rates", () => {
    const sr = (k: string) => (() => { const r = buildStrikeSeries(H, [], k).rival; return r[r.length - 1] as number; })();
    expect(sr("tendulkar")).toBeCloseTo(54.05, 1); // 54.08 published: one 1990 innings has no balls figure
    expect(sr("kohli")).toBeCloseTo(55.58, 1);
    expect(sr("brook")).toBeCloseTo(86.25, 1);
  });
  it("Root's played Joburg Test is included, from the balls the job recorded", () => {
    const withJoburg = buildStrikeSeries(H, fxPlayed.map(fixtureInns), "tendulkar");
    const without = buildStrikeSeries(H, [], "tendulkar");
    expect(withJoburg.root.length).toBe(without.root.length + 1);
    expect(withJoburg.root[withJoburg.root.length - 1]).not.toBe(without.root[without.root.length - 1]);
  });
  it("is remembered in the link (c=s)", () => {
    expect(encodeState(100, {}, "innings", "worm", "tendulkar", "sr")).toContain("&c=s");
    expect(decodeState("#r=100&v=w&c=s", 100).metric).toBe("sr");
  });
});
