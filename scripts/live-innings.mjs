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
const stillBatting = (b) => /^batting$/i.test((b["dismissal-text"] ?? "").trim());

/**
 * @returns {{ status: "none" | "pending" | "ok", innings?: ([number, number] | null)[] }}
 *   none = he is not in any batting row (did not play, or never batted); pending = a row still says "batting".
 *   innings = [1st, 2nd] slots as [runs, notOut], null where he did not bat, trailing nulls dropped.
 */
export function extractInnings(scorecard, names) {
  const want = new Set(names);
  const slots = [null, null];
  let found = false;
  for (const inn of scorecard ?? []) {
    const n = Number(/inning\s*(\d)/i.exec(inn.inning ?? "")?.[1] ?? NaN);
    for (const b of inn.batting ?? []) {
      if (!want.has(norm(b.batsman?.name))) continue;
      found = true;
      if (stillBatting(b)) return { status: "pending" };
      const k = n === 2 ? 1 : n === 1 ? 0 : slots[0] === null ? 0 : 1; // unlabelled: first sighting is the 1st innings
      slots[k] = [Number(b.r) || 0, notOutRow(b) ? 1 : 0];
    }
  }
  if (!found) return { status: "none" };
  while (slots.length && slots[slots.length - 1] === null) slots.pop();
  return { status: "ok", innings: slots };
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
