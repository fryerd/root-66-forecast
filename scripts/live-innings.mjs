// Pulls one batsman's innings out of a CricketData match scorecard. Pure (no network), so it can be tested.
// The API labels innings loosely ("england Inning 1", even "South Africa,England Inning 1"), so the slot comes
// from the innings NUMBER in the label (1st or 2nd innings of that team), not from the team name.

const norm = (s) => (s ?? "").toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();

/** The batsmen we follow beyond the Cricsheet history: key -> team and the names the API may use. */
export const TRACKED = {
  brook: { team: "England", names: ["harry brook"] },
  smith: { team: "Australia", names: ["steven smith", "steve smith"] },
  williamson: { team: "New Zealand", names: ["kane williamson"] },
};

const notOutRow = (b) => /not out|retired hurt|retired not out/i.test(b["dismissal-text"] ?? "") || b.dismissal === "not out";
/** [balls faced] when the API gives a sensible number, else nothing (the strike-rate chart then skips that innings). */
const ballsOf = (b) => (b.b !== undefined && b.b !== "" && Number.isFinite(Number(b.b)) && Number(b.b) > 0 ? [Number(b.b)] : []);
const stillBatting = (b) => /^batting$/i.test((b["dismissal-text"] ?? "").trim());

/**
 * The free API updates a live innings' team score but often leaves the batter rows frozen near the start of the innings.
 * If the batters' runs fall well short of the team score, the rows can't be trusted.
 */
export function staleInnings(inn, scores) {
  const total = (scores ?? []).find((x) => x.inning === inn.inning)?.r;
  if (typeof total !== "number") return false;
  if (!(inn.batting ?? []).some(stillBatting)) return false; // a finished innings is complete
  const sum = (inn.batting ?? []).reduce((a, b) => a + (Number(b.r) || 0), 0);
  return total - sum > Math.max(12, 0.15 * total); // extras explain a gap of up to about 15%
}

/**
 * @returns {{ status: "none" | "pending" | "ok", innings?: ([number, number] | null)[] }}
 *   none = he is not in any batting row (did not play, or never batted); pending = a row still says "batting".
 *   innings = [1st, 2nd] slots as [runs, notOut, balls?], null where he did not bat, trailing nulls dropped.
 *   With { live: true } (a Test in progress) a "batting" row is read as runs so far and `batting` says which innings.
 */
export function extractInnings(scorecard, names, { live = false, scores = [] } = {}) {
  const want = new Set(names);
  const slots = [null, null];
  let batting = null; // live only: which innings (0 or 1) he is batting in right now
  let found = false;
  for (const inn of scorecard ?? []) {
    if (live && staleInnings(inn, scores)) continue; // the batter list is behind the team score: don't show wrong numbers
    const n = Number(/inning\s*(\d)/i.exec(inn.inning ?? "")?.[1] ?? NaN);
    for (const b of inn.batting ?? []) {
      if (!want.has(norm(b.batsman?.name))) continue;
      found = true;
      const k = n === 2 ? 1 : n === 1 ? 0 : slots[0] === null ? 0 : 1; // unlabelled: first sighting is the 1st innings
      if (stillBatting(b)) {
        if (!live) return { status: "pending" }; // a finished Test must never be locked in on a "batting" row
        batting = k;
        slots[k] = [Number(b.r) || 0, 1];
        continue;
      }
      slots[k] = [Number(b.r) || 0, notOutRow(b) ? 1 : 0, ...ballsOf(b)];
    }
  }
  if (!found) return { status: "none" };
  while (slots.length && slots[slots.length - 1] === null) slots.pop();
  return live ? { status: "ok", innings: slots, batting } : { status: "ok", innings: slots };
}

/** Add the Test to a player's live list unless it is already there (by matchId) or Cricsheet already has it (within 2 days). */
export function addLive(list, historyDates, entry) {
  const day = (d) => Date.parse(d) / 86400000;
  if (list.some((e) => e[4] === entry[4])) return false;
  if (historyDates.some((d) => Math.abs(day(d) - day(entry[0])) <= 2)) return false;
  list.push(entry);
  list.sort((a, b) => a[0].localeCompare(b[0]));
  return true;
}

/**
 * A finished innings can never be un-scored, so once one is recorded for a Test in progress keep it, even if a later
 * read of the (laggy) API no longer shows it. `api` is what this read found; `known` is what we held before.
 * Both are { innings: [runs|null, runs|null], notOut: [bool, bool], batting: 0|1|null }.
 */
export function keepKnownInnings(known, api) {
  const out = { innings: [null, null], notOut: [false, false], batting: api.batting ?? null };
  for (const k of [0, 1]) {
    const fromApi = api.innings[k];
    const kept = fromApi === null && known?.innings?.[k] != null && known.batting !== k;
    out.innings[k] = kept ? known.innings[k] : fromApi;
    out.notOut[k] = kept ? !!known.notOut?.[k] : !!api.notOut[k];
  }
  return out;
}
