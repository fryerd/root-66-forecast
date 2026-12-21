// Maths for the worm chart: career runs after each Test, Root v a rival batsman.
export type Inn = [number, number] | null; // [runs, notOut]; null = did not bat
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
