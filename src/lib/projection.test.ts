import { describe, expect, it } from "vitest";
import fixtures from "../data/fixtures.json";
import { decodeState, encodeState, project, splitDial, type Fixture } from "./projection";

const base = { careerRuns: 14445, target: 15921, fixtures: fixtures as Fixture[], dial: 100, overrides: {} };

describe("project", () => {
  it("matches the worked table: passes in Test #16 by 24 runs at 100/Test", () => {
    const p = project(base);
    expect(p.rows[0].after).toBe(14445);
    expect(p.rows[0].played).toBe(true);
    expect(p.rows[0].inn).toEqual([19, 148]);
    expect(p.rows[0].notOut).toEqual([false, true]);
    expect(p.rows[11].after).toBe(15545);
    expect(p.passIndex).toBe(15);
    expect(p.rows[15].after).toBe(15945);
    expect(p.margin).toBe(24);
    expect(p.testsToGo).toBe(15);
    expect(p.rows[15].fixture).toBeNull();
  });

  it("default scenario (68 per innings) passes at The Oval in the 2nd innings", () => {
    const p = project({ ...base, dial: 136 });
    const row = p.rows[p.passIndex];
    expect(row.n).toBe(12);
    expect(row.fixture?.venue).toBe("The Oval");
    expect(row.after - row.runs + row.inn[0]).toBeLessThanOrEqual(15921); // not passed after the 1st innings
    expect(row.after).toBeGreaterThan(15921);
  });

  it("at his current average (51 per innings) he passes in the 1st innings of the 16th Test", () => {
    const p = project({ ...base, dial: 102 });
    const row = p.rows[p.passIndex];
    expect(row.n).toBe(16);
    expect(row.fixture).toBeNull();
    expect(row.after - row.runs + row.inn[0]).toBeGreaterThan(15921);
  });

  it("splits the dial across two innings", () => {
    expect(splitDial(100)).toEqual([50, 50]);
    expect(splitDial(105)).toEqual([53, 52]);
    const p = project({ ...base, dial: 105 });
    expect(p.rows[1].inn).toEqual([53, 52]);
    expect(p.rows[1].runs).toBe(105);
  });

  it("passes sooner with a higher dial, inside announced fixtures", () => {
    const p = project({ ...base, dial: 140 });
    expect(p.passIndex).toBeLessThan(12);
    expect(p.rows.length).toBe(17); // announced 12 + 5 TBC always shown
    expect(p.rows.slice(12).every((r) => r.fixture === null)).toBe(true);
  });

  it("per-innings overrides win over the dial", () => {
    const p = project({ ...base, overrides: { "2.1": 200, "2.2": 100 } });
    expect(p.rows[1].inn).toEqual([200, 100]);
    expect(p.rows[1].overridden).toEqual([true, true]);
    expect(p.rows[1].after).toBe(14745);
    const q = project({ ...base, overrides: { "2.2": 0 } });
    expect(q.rows[1].inn).toEqual([50, 0]);
    expect(q.rows[1].overridden).toEqual([false, true]);
  });

  it("always shows five TBC Tests after the Ashes, even when he passes earlier", () => {
    const p = project({ ...base, dial: 200 });
    expect(p.passIndex).toBeLessThan(12);
    expect(p.rows.length).toBe(17);
    expect(p.rows[16].toGo).toBeLessThan(0); // rows after the pass are past the target
  });

  it("passes later than the minimum five TBC rows when the dial is low", () => {
    const p = project({ ...base, dial: 60 });
    expect(p.rows.length).toBeGreaterThan(17);
    expect(p.rows[p.rows.length - 1].passes).toBe(true);
  });

  it("reports not reached when the cap is hit", () => {
    const p = project({ ...base, dial: 0 });
    expect(p.passIndex).toBe(-1);
  });
});

describe("share state", () => {
  it("round-trips", () => {
    const h = encodeState(120, { "3.1": 150, "5.2": 10 });
    expect(decodeState(h, 100)).toEqual({ dial: 120, overrides: { "3.1": 150, "5.2": 10 }, mode: "test", view: "main", rival: "tendulkar" });
  });
  it("round-trips the per-innings dial mode", () => {
    const h = encodeState(100, {}, "innings");
    expect(h).toContain("m=i");
    expect(decodeState(h, 100).mode).toBe("innings");
    expect(decodeState(encodeState(100, {}, "test"), 100, "innings").mode).toBe("test");
  });
  it("uses the default mode when the link has none", () => {
    expect(decodeState("#r=120", 100, "innings").mode).toBe("innings");
    expect(decodeState("", 136, "innings")).toEqual({ dial: 136, overrides: {}, mode: "innings", view: "main", rival: "tendulkar" });
  });
  it("rejects a dial of 0 and treats a missing value as the default", () => {
    expect(decodeState("#r=0&m=i", 102, "innings").dial).toBe(102);
    expect(decodeState("#r=2&m=i", 102, "innings").dial).toBe(2);
    expect(decodeState("#m=i", 102, "innings").dial).toBe(102);
  });
  it("falls back on junk", () => {
    expect(decodeState("#r=abc&o=x:y,3:9", 100)).toEqual({ dial: 100, overrides: {}, mode: "test", view: "main", rival: "tendulkar" });
  });
});
