import type { Fixture } from "./projection";

export interface Career {
  runs: number;
  innings: number;
  notOuts: number;
}

/** Career totals from the data job (finished Tests only) plus Root's innings so far in a Test still in progress. */
export function withLiveCareer(base: Career, fixtures: Fixture[]): Career {
  const out = { ...base };
  for (const f of fixtures) {
    if (f.played || !f.live) continue;
    for (const k of [0, 1] as const) {
      const r = f.live.innings[k];
      if (r === null) continue;
      out.runs += r;
      out.innings += 1;
      if (f.live.notOut[k]) out.notOuts += 1;
    }
  }
  return out;
}
