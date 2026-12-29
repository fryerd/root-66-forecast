export interface Fixture {
  date: string;
  opponent: string;
  venue: string;
  note?: string;
  played?: boolean;
  actualRuns?: number;
  /** actual runs in each innings, for played Tests */
  innings?: [number, number];
  notOut?: [boolean, boolean];
  /** A Test in progress: Root's runs so far per innings (null = not batted yet), and which innings he is in right now. */
  live?: { innings: [number | null, number | null]; notOut: [boolean, boolean]; batting: 0 | 1 | null; status?: string };
}

export type LiveKind = "done" | "batting" | null;

export type Overrides = Record<string, number>; // key "<test>.<innings>", e.g. "3.2"
export type DialMode = "test" | "innings";

export interface Row {
  n: number;
  fixture: Fixture | null; // null = TBC placeholder
  inn: [number, number];
  notOut: [boolean, boolean];
  overridden: [boolean, boolean];
  liveKind: [LiveKind, LiveKind]; // innings Root has batted in a Test still in progress
  runs: number;
  played: boolean;
  after: number;
  toGo: number; // negative once passed
  passes: boolean; // first row to pass the target
}

export interface Projection {
  rows: Row[];
  passIndex: number; // -1 if not reached within the cap
  testsToGo: number; // unplayed Tests up to and including the passing one
  margin: number;
}

export const MAX_TESTS = 80;
/** Always show this many TBC Tests after the last announced fixture. */
export const MIN_TBC_AFTER_SCHEDULE = 5;

/** Split a per-Test dial value into two innings (odd values give the extra run to the 1st). */
export const splitDial = (dial: number): [number, number] => [Math.ceil(dial / 2), Math.floor(dial / 2)];

/**
 * careerRuns already includes every played fixture. Upcoming innings use
 * overrides["<test>.<innings>"] if set, otherwise half the per-Test dial.
 * After the announced fixtures we append TBC rows: always at least five, and more until Root passes the target.
 */
export function project(opts: {
  careerRuns: number;
  target: number;
  fixtures: Fixture[];
  dial: number; // runs per Test
  overrides: Overrides;
}): Projection {
  const { careerRuns, target, fixtures, dial, overrides } = opts;
  const playedSum = fixtures.reduce((s, f) => s + (f.played ? f.actualRuns ?? 0 : 0), 0);
  // careerRuns already counts runs so far in a Test in progress; the row adds them back, so take them out here.
  const liveSum = fixtures.reduce((s, f) => s + (!f.played && f.live ? f.live.innings.reduce<number>((a, r) => a + (r ?? 0), 0) : 0), 0);
  let total = careerRuns - playedSum - liveSum;
  const rows: Row[] = [];
  let passIndex = -1;
  const [d1, d2] = splitDial(dial);

  const push = (fixture: Fixture | null, n: number) => {
    const played = !!fixture?.played;
    let inn: [number, number];
    let overridden: [boolean, boolean] = [false, false];
    const liveKind: [LiveKind, LiveKind] = [null, null];
    const lv = !played ? fixture?.live : undefined;
    if (played) {
      const a = fixture!.innings;
      inn = a ?? [fixture!.actualRuns ?? 0, 0];
    } else {
      const o1 = overrides[`${n}.1`];
      const o2 = overrides[`${n}.2`];
      inn = [o1 ?? d1, o2 ?? d2];
      overridden = [o1 !== undefined, o2 !== undefined];
      if (lv) {
        // Innings already batted are actual. One he is still batting in counts as the higher of his score so far and the forecast.
        for (const k of [0, 1] as const) {
          const so_far = lv.innings[k];
          if (so_far === null) continue;
          liveKind[k] = lv.batting === k ? "batting" : "done";
          inn[k] = lv.batting === k ? Math.max(so_far, inn[k]) : so_far;
          overridden[k] = false;
        }
      }
    }
    const runs = played ? fixture!.actualRuns ?? inn[0] + inn[1] : inn[0] + inn[1];
    total += runs;
    const passes = passIndex === -1 && total > target;
    if (passes) passIndex = rows.length;
    rows.push({
      n,
      fixture,
      inn,
      notOut: played ? fixture!.notOut ?? [false, false] : lv ? lv.notOut : [false, false],
      overridden,
      liveKind,
      runs,
      played,
      after: total,
      toGo: target - total,
      passes,
    });
  };

  fixtures.forEach((f, i) => push(f, i + 1));
  const minRows = fixtures.length + MIN_TBC_AFTER_SCHEDULE;
  while ((passIndex === -1 || rows.length < minRows) && rows.length < MAX_TESTS) push(null, rows.length + 1);

  const keep = passIndex === -1 ? rows.length : Math.max(passIndex + 1, minRows);
  const trimmed = rows.slice(0, keep);
  const testsToGo = passIndex === -1 ? 0 : trimmed.slice(0, passIndex + 1).filter((r) => !r.played).length;
  return {
    rows: trimmed,
    passIndex,
    testsToGo,
    margin: passIndex === -1 ? 0 : rows[passIndex].after - target,
  };
}

import { DEFAULT_RIVAL, isRival, type RivalKey } from "./rivals";
import type { Metric } from "./worm";

export type View = "main" | "worm" | "past";

/** Share-link encoding: #r=136&m=i&o=3.1:75,3.2:20&v=w (r = runs per Test, m = dial mode: i or t, v=w = chart page, v=p = past fixtures, x=kohli = the batsman on the chart; left out for Tendulkar) */
export function encodeState(dial: number, overrides: Overrides, mode: DialMode = "test", view: View = "main", rival: RivalKey = DEFAULT_RIVAL, metric: Metric = "runs"): string {
  const o = Object.entries(overrides).map(([k, v]) => `${k}:${v}`).join(",");
  return `r=${dial}&m=${mode === "innings" ? "i" : "t"}${o ? `&o=${o}` : ""}${view === "worm" ? "&v=w" : view === "past" ? "&v=p" : ""}${rival === DEFAULT_RIVAL ? "" : `&x=${rival}`}${metric === "avg" ? "&c=a" : metric === "sr" ? "&c=s" : ""}`;
}

export function decodeState(
  hash: string,
  defaultDial: number,
  defaultMode: DialMode = "test",
): { dial: number; overrides: Overrides; mode: DialMode; view: View; rival: RivalKey; metric: Metric } {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const rRaw = p.get("r");
  const r = rRaw === null || rRaw === "" ? NaN : Number(rRaw);
  const dial = Number.isFinite(r) && r >= 2 && r <= 200 ? r : defaultDial;
  const m = p.get("m");
  const mode: DialMode = m === "i" ? "innings" : m === "t" ? "test" : defaultMode;
  const overrides: Overrides = {};
  for (const part of (p.get("o") ?? "").split(",")) {
    const [k, v] = part.split(":");
    const val = Number(v);
    if (/^[1-9]\d*\.[12]$/.test(k ?? "") && v !== undefined && Number.isFinite(val) && val >= 0 && val <= 400)
      overrides[k] = val;
  }
  const v = p.get("v");
  const view: View = v === "w" ? "worm" : v === "p" ? "past" : "main";
  const x = p.get("x");
  return { dial, overrides, mode, view, rival: isRival(x) ? x : DEFAULT_RIVAL, metric: p.get("c") === "a" ? "avg" : p.get("c") === "s" ? "sr" : "runs" };
}
