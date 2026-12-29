// Maths for the worm chart: career runs after each Test, Root v a rival batsman.
export type Inn = [number, number, number?] | null; // [runs, notOut, balls faced if known]; null = did not bat
// [start date, innings, opponent?, ground?]. Root's entries have one slot per England innings; opponent and ground are Root's only.
export type HistoryTest = [string, Inn[], string?, string?, string?]; // 5th = the API match id (live Tests only)
export type History = { root: HistoryTest[] } & Record<string, HistoryTest[]>;

/** History from Cricsheet plus the Tests the daily job has added since (src/data/live.json). Cricsheet wins if it has caught up. */
export function withLive(history: History, live: Record<string, unknown>): History {
  const day = (d: string) => Date.parse(d) / 86400000;
  const out: History = { ...history };
  for (const [key, tests] of Object.entries(live)) {
    if (!Array.isArray(tests) || !out[key]) continue;
    const have = out[key];
    const extra = (tests as HistoryTest[]).filter((t) => !have.some((h) => Math.abs(day(h[0]) - day(t[0])) <= 2));
    out[key] = [...have, ...extra].sort((a, b) => a[0].localeCompare(b[0]));
  }
  return out;
}

export const testRuns = (t: HistoryTest) => t[1].reduce((s, i) => s + (i ? i[0] : 0), 0);

/** Running total; index n = runs after n Tests (index 0 = 0). */
export function cumulative(runsPerTest: number[], start = 0): number[] {
  const out = [start];
  for (const r of runsPerTest) out.push(out[out.length - 1] + r);
  return out;
}

export interface WormSeries {
  rival: number[]; // rival[n] = the rival's runs after n Tests (n = 0..his last Test)
  root: number[]; // root[n] = Root's runs after n Tests played (n = 0..nowTests)
  nowTests: number; // Tests Root has played
  forecast: number[]; // forecast[k] = Root's runs after Test nowTests + 1 + k
}

/** playedRuns: runs in each Test played since the history ended; forecastRuns: runs per upcoming Test. */
export function buildSeries(history: History, playedRuns: number[], forecastRuns: number[], rivalKey = "tendulkar"): WormSeries {
  const rival = cumulative(history[rivalKey].map(testRuns));
  const root = cumulative([...history.root.map(testRuns), ...playedRuns]);
  const nowTests = root.length - 1;
  const forecast = cumulative(forecastRuns, root[nowTests]).slice(1);
  return { rival, root, nowTests, forecast };
}

export interface Readout {
  n: number; // Tests played
  rival: number;
  rivalDone: boolean; // the rival's career has ended by this point
  root: number;
  isForecast: boolean;
  gap: number; // Root minus the rival (negative = Root behind)
}

export function maxTests(s: WormSeries): number {
  return s.nowTests + s.forecast.length;
}

export function readoutAt(s: WormSeries, n: number): Readout {
  const at = Math.max(1, Math.min(maxTests(s), Math.round(n)));
  const lastR = s.rival.length - 1;
  const rival = s.rival[Math.min(at, lastR)];
  const isForecast = at > s.nowTests;
  const root = isForecast ? s.forecast[at - s.nowTests - 1] : s.root[at];
  return { n: at, rival, rivalDone: at > lastR, root, isForecast, gap: root - rival };
}

/** Index into s.forecast of the first Test that takes Root past the target, or -1. */
export function passIndex(s: WormSeries, target: number): number {
  return s.forecast.findIndex((v) => v > target);
}

export function layout(s: WormSeries, target: number) {
  // Already past the rival: nothing to cross, so draw the whole forecast.
  const pi = s.root[s.nowTests] > target ? -1 : passIndex(s, target);
  const shown = pi === -1 ? s.forecast : s.forecast.slice(0, pi + 1);
  const xMax = Math.ceil(Math.max(s.rival.length - 1, s.nowTests + shown.length) / 25) * 25;
  // Size the axis for the whole forecast, not just up to the passing Test, so the hover dot never leaves the chart.
  const top = Math.max(target, ...s.forecast, s.root[s.nowTests]);
  const yMax = Math.max(16500, Math.ceil(top / 1000) * 1000 + 500);
  const yTicks: number[] = [];
  for (let v = 4000; v < yMax; v += 4000) yTicks.push(v);
  return { xMax, yMax, yTicks, shown };
}

// ---- Career batting average after each Test ----
export type Metric = "runs" | "avg" | "sr";
/** The average is too jumpy over the first few Tests, so the chart draws Tests 0 to AVG_FROM as a flat dotted line. */
export const AVG_FROM = 10;

/** Average = runs ÷ (innings − not outs). Index n = after n Tests; null while he has no completed innings. */
export function cumulativeAverage(tests: Inn[][]): (number | null)[] {
  const out: (number | null)[] = [null];
  let runs = 0, inns = 0, notOuts = 0;
  for (const t of tests) {
    for (const i of t) {
      if (!i) continue;
      runs += i[0];
      inns += 1;
      notOuts += i[1];
    }
    out.push(inns - notOuts > 0 ? runs / (inns - notOuts) : null);
  }
  return out;
}

/** Innings of a Test the daily job has recorded as played (second slot dropped if he did not bat in it). */
export function fixtureInns(f: { innings?: [number, number]; notOut?: [boolean, boolean]; actualRuns?: number; battedInnings?: number; balls?: number[] }): Inn[] {
  const runs = f.innings ?? [f.actualRuns ?? 0, 0];
  return runs.slice(0, f.battedInnings ?? 2).map((r, i): Inn => (f.balls?.[i] ? [r, f.notOut?.[i] ? 1 : 0, f.balls[i]] : [r, f.notOut?.[i] ? 1 : 0]));
}

/** Innings of an upcoming Test as the forecast sees them: both batted. */
export const rowInns = (inn: [number, number], notOut: [boolean, boolean]): Inn[] => [
  [inn[0], notOut[0] ? 1 : 0],
  [inn[1], notOut[1] ? 1 : 0],
];

export interface AvgSeries {
  rival: (number | null)[]; // rival[n] = his average after n Tests
  root: (number | null)[]; // root[n], n = 0..nowTests
  forecast: (number | null)[]; // forecast[k] = Root's average after Test nowTests + 1 + k
}

export function buildAverageSeries(history: History, playedTests: Inn[][], forecastTests: Inn[][], rivalKey = "tendulkar"): AvgSeries {
  const rival = cumulativeAverage(history[rivalKey].map((t) => t[1]));
  const all = cumulativeAverage([...history.root.map((t) => t[1]), ...playedTests, ...forecastTests]);
  const now = history.root.length + playedTests.length;
  return { rival, root: all.slice(0, now + 1), forecast: all.slice(now + 1) };
}

export function avgReadoutAt(a: AvgSeries, n: number): Readout {
  const nowTests = a.root.length - 1;
  const at = Math.max(AVG_FROM, Math.min(nowTests + a.forecast.length, Math.round(n)));
  const lastR = a.rival.length - 1;
  const rival = a.rival[Math.min(at, lastR)] ?? 0;
  const isForecast = at > nowTests;
  const root = (isForecast ? a.forecast[at - nowTests - 1] : a.root[at]) ?? 0;
  return { n: at, rival, rivalDone: at > lastR, root, isForecast, gap: root - rival };
}

/** Axis for the average chart: fitted to Test 10 onwards (the early, noisy Tests would stretch it). */
export function avgLayout(a: AvgSeries, shownForecast: number) {
  const vals = [...a.rival.slice(AVG_FROM), ...a.root.slice(AVG_FROM), ...a.forecast.slice(0, shownForecast)].filter((v): v is number => v !== null);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const step = hi - lo > 30 ? 10 : 5;
  const yMin = Math.max(0, Math.floor((lo - 1) / step) * step);
  const yMax = Math.ceil((hi + 1) / step) * step;
  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax; v += step) yTicks.push(v);
  return { yMin, yMax, yTicks };
}

// ---- Career strike rate after each Test ----
/** Runs per 100 balls. Innings without a balls-faced figure are left out of both runs and balls. */
export function cumulativeStrikeRate(tests: Inn[][]): (number | null)[] {
  const out: (number | null)[] = [null];
  let runs = 0, balls = 0;
  for (const t of tests) {
    for (const i of t) {
      if (!i || !i[2]) continue;
      runs += i[0];
      balls += i[2];
    }
    out.push(balls > 0 ? (100 * runs) / balls : null);
  }
  return out;
}

export function buildStrikeSeries(history: History, playedTests: Inn[][], rivalKey = "tendulkar"): AvgSeries {
  const rival = cumulativeStrikeRate(history[rivalKey].map((t) => t[1]));
  const all = cumulativeStrikeRate([...history.root.map((t) => t[1]), ...playedTests]);
  return { rival, root: all, forecast: [] };
}
