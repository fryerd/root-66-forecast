import { describe, expect, it } from "vitest";
import { addLive, extractInnings, TRACKED } from "./live-innings.mjs";

const row = (name, r, text = `c x b y`) => ({ batsman: { id: "i", name }, r, "dismissal-text": text });
const card = [
  { inning: "australia Inning 1", batting: [row("Usman Khawaja", 10), row("Steven Smith", 91, "not out")] },
  { inning: "New Zealand,Australia Inning 1", batting: [row("Kane Williamson", 55)] },
  { inning: "australia Inning 2", batting: [row("Steve Smith", 4)] },
];

describe("extractInnings", () => {
  it("reads 1st and 2nd innings by the innings number, with not-out", () => {
    expect(extractInnings(card, TRACKED.smith.names)).toEqual({ status: "ok", innings: [[91, 1], [4, 0]] });
  });
  it("puts a second-innings-only knock in the 2nd slot, and drops trailing empties", () => {
    const c = [{ inning: "england Inning 2", batting: [row("Harry Brook", 33)] }];
    expect(extractInnings(c, TRACKED.brook.names)).toEqual({ status: "ok", innings: [null, [33, 0]] });
    const d = [{ inning: "england Inning 1", batting: [row("Harry Brook", 7)] }];
    expect(extractInnings(d, TRACKED.brook.names).innings).toEqual([[7, 0]]);
  });
  it("copes with the muddled 'Team,Team Inning N' label", () => {
    expect(extractInnings(card, TRACKED.williamson.names)).toEqual({ status: "ok", innings: [[55, 0]] });
  });
  it("says none when he is not in the card, and pending when a row still says batting", () => {
    expect(extractInnings(card, TRACKED.brook.names)).toEqual({ status: "none" });
    const live = [{ inning: "england Inning 1", batting: [row("Harry Brook", 20, "batting")] }];
    expect(extractInnings(live, TRACKED.brook.names)).toEqual({ status: "pending" });
  });
  it("does not confuse a different Smith", () => {
    const c = [{ inning: "england Inning 1", batting: [row("Jamie Smith", 80)] }];
    expect(extractInnings(c, TRACKED.smith.names)).toEqual({ status: "none" });
  });
});

describe("extractInnings, Test in progress", () => {
  it("reads a batsman still in as runs so far, and says which innings", () => {
    const c = [
      { inning: "england Inning 1", batting: [row("Joe Root", 46)] },
      { inning: "england Inning 2", batting: [row("Joe Root", 10, "batting")] },
    ];
    expect(extractInnings(c, ["joe root"], { live: true })).toEqual({ status: "ok", innings: [[46, 0], [10, 1]], batting: 1 });
  });
  it("still refuses to read a finished Test off a 'batting' row", () => {
    const c = [{ inning: "england Inning 1", batting: [row("Joe Root", 10, "batting")] }];
    expect(extractInnings(c, ["joe root"])).toEqual({ status: "pending" });
  });
});

describe("addLive", () => {
  it("adds once, keeps date order, and skips Tests Cricsheet already has", () => {
    const list = [];
    expect(addLive(list, ["2026-12-09"], ["2026-12-17", [[1, 0]], "England", "Johannesburg", "m1"])).toBe(true);
    expect(addLive(list, [], ["2026-12-17", [[1, 0]], "England", "Johannesburg", "m1"])).toBe(false); // same match
    expect(addLive(list, ["2026-12-09"], ["2026-12-10", [[2, 0]], "X", "Y", "m2"])).toBe(false); // within 2 days of history
    expect(addLive(list, [], ["2026-12-26", [[3, 0]], "England", "Centurion", "m3"])).toBe(true);
    expect(list.map((e) => e[4])).toEqual(["m1", "m3"]);
  });
});
