import { describe, expect, it } from "vitest";
import { applyFeed } from "./liveFeed";
import type { Fixture } from "./projection";

const fx = [
  { date: "2026-12-17", opponent: "SA", venue: "Jo'burg", played: true, actualRuns: 167, innings: [19, 148], notOut: [false, true], matchId: "j" },
  { date: "2026-12-26", opponent: "SA", venue: "Centurion", matchId: "c", live: { innings: [46, null], notOut: [false, false], batting: null } },
] as unknown as Fixture[];
const committed = Date.parse("2026-12-27T16:20:00Z");
const now = Date.parse("2026-12-27T17:00:00Z");
const feed = (over = {}) => ({ matchId: "c", fetchedAt: "2026-12-27T16:50:00Z", started: true, ended: false, live: { innings: [46, 10], notOut: [false, true], batting: 1 }, ...over });

describe("applyFeed", () => {
  it("puts a newer live reading on its Test", () => {
    const out = applyFeed(fx, feed(), committed, now);
    expect(out[1].live).toMatchObject({ innings: [46, 10], batting: 1 });
    expect(out[0]).toBe(fx[0]); // other Tests untouched
  });
  it("ignores a reading older than the data the site was built with, or older than 36 hours", () => {
    expect(applyFeed(fx, feed({ fetchedAt: "2026-12-27T16:10:00Z" }), committed, now)).toBe(fx);
    expect(applyFeed(fx, feed({ fetchedAt: "2026-12-25T10:00:00Z" }), 0, now)).toBe(fx);
  });
  it("ignores another match, a finished Test, and junk", () => {
    expect(applyFeed(fx, feed({ matchId: "other" }), committed, now)[1]).toBe(fx[1]);
    expect(applyFeed(fx, feed({ matchId: "j" }), committed, now)[0]).toBe(fx[0]);
    for (const junk of [null, {}, "x", 5, { matchId: 1 }]) expect(applyFeed(fx, junk, committed, now)).toBe(fx);
  });
  it("clears the live score when Root has not batted yet", () => {
    expect(applyFeed(fx, feed({ live: null }), committed, now)[1].live).toBeUndefined();
  });
});
