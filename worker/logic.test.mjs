import { describe, expect, it } from "vitest";
import { POLL_CAP_PER_DAY, afterError, nextStart, nextState, pickMatch, shouldPoll } from "./logic.mjs";

const at = (s) => new Date(s);
const fx = [
  { date: "2026-12-17", matchId: "joburg", played: true, final: true },
  { date: "2026-12-26", matchId: "cent", venue: "Centurion" },
  { date: "2027-01-03", matchId: "cape" },
];

describe("pickMatch", () => {
  it("follows the Test that has started and not finished", () => {
    expect(pickMatch(fx, at("2026-12-27T10:00:00Z")).matchId).toBe("cent");
  });
  it("follows nothing before a Test starts, between Tests, or once it is long over", () => {
    expect(pickMatch(fx, at("2026-12-25T10:00:00Z"))).toBeNull();
    expect(pickMatch(fx, at("2027-01-02T10:00:00Z"))).toBeNull(); // Centurion began 7 days ago
  });
});

describe("shouldPoll", () => {
  const m = { matchId: "cent" };
  const now = at("2026-12-27T10:20:00Z");
  const V = { v: 2 };
  it("polls while play is on", () => expect(shouldPoll(m, {}, now).poll).toBe(true));
  it("does nothing with no Test, overnight, when finished, or at the daily cap", () => {
    expect(shouldPoll(null, {}, now).poll).toBe(false);
    expect(shouldPoll(m, { ...V, sleepUntil: "2026-12-27T20:00:00Z" }, now).poll).toBe(false);
    expect(shouldPoll(m, { ...V, sleepUntil: "2026-12-27T08:00:00Z" }, now).poll).toBe(true); // slept long enough
    expect(shouldPoll(m, { ...V, endedId: "cent" }, now).poll).toBe(false);
    expect(shouldPoll(m, { ...V, day: "2026-12-27", polls: POLL_CAP_PER_DAY }, now).poll).toBe(false);
    expect(shouldPoll(m, { ...V, day: "2026-12-26", polls: POLL_CAP_PER_DAY }, now).poll).toBe(true); // a new day resets
  });
  it("before the start it only polls in the first 10 minutes of each hour", () => {
    expect(shouldPoll(m, { ...V, started: false }, at("2026-12-26T06:20:00Z")).poll).toBe(false);
    expect(shouldPoll(m, { ...V, started: false }, at("2026-12-26T06:05:00Z")).poll).toBe(true);
  });
});

describe("nextStart", () => {
  it("wakes 20 minutes before the daily start: later today if it is still early, else tomorrow", () => {
    expect(nextStart(at("2026-12-29T04:50:00Z"), "2026-12-26T08:00:00").toISOString()).toBe("2026-12-29T07:40:00.000Z"); // the bug: a stale 'Stumps' at 04:50
    expect(nextStart(at("2026-12-29T15:30:00Z"), "2026-12-26T08:00:00").toISOString()).toBe("2026-12-30T07:40:00.000Z");
    expect(nextStart(at("2026-12-29T15:30:00Z"), undefined).toISOString()).toBe("2026-12-30T03:30:00.000Z"); // unknown start: 12 hours
  });
  it("forgets bookkeeping from before the fix", () => {
    expect(shouldPoll({ matchId: "cent" }, { sleepUntil: "2026-12-29T16:50:00Z" }, at("2026-12-29T11:00:00Z")).poll).toBe(true);
  });
});

describe("nextState and afterError", () => {
  const m = { matchId: "cent" };
  const t = at("2026-12-27T15:00:00Z");
  it("counts polls, resets each day, and after stumps sleeps until just before play starts", () => {
    const a = nextState({}, m, { matchStarted: true, status: "Day 2: Stumps - SA lead by 63", dateTimeGMT: "2026-12-26T08:00:00" }, t);
    expect(a).toMatchObject({ v: 2, day: "2026-12-27", polls: 1, started: true, sleepUntil: "2026-12-28T07:40:00.000Z" });
    expect(nextState(a, m, { matchStarted: true, status: "Day 3: Session 1" }, at("2026-12-28T09:00:00Z"))).toMatchObject({ polls: 1, sleepUntil: undefined });
    expect(nextState({ day: "2026-12-27", polls: 5 }, m, { matchStarted: true, status: "live" }, t).polls).toBe(6);
  });
  it("remembers a finished Test, and backs off for an hour when the API limit is hit", () => {
    expect(nextState({}, m, { matchStarted: true, matchEnded: true, status: "SA won" }, t).endedId).toBe("cent");
    expect(afterError({}, "hits today exceeded hits limit", t).sleepUntil).toBe("2026-12-27T16:00:00.000Z");
    expect(afterError({}, "timeout", t).sleepUntil).toBeUndefined();
  });
});
