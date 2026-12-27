// The Worker's decisions, kept apart from the network code so they can be tested.
// Budget: the free API allows 100 hits a day and the daily GitHub job uses about 12 of them, so live polling is capped.

export const POLL_CAP_PER_DAY = 60;
const HOUR = 3600 * 1000;

/** The Test to follow: an England fixture with a match id that has started (date reached), is not finished, and began within 6 days. */
export function pickMatch(fixtures, now) {
  const today = now.toISOString().slice(0, 10);
  const earliest = new Date(now.getTime() - 6 * 24 * HOUR).toISOString().slice(0, 10);
  return fixtures.find((f) => f.matchId && !f.played && !f.final && f.date <= today && f.date >= earliest) ?? null;
}

/**
 * Should this 10-minute tick spend an API hit?
 * state: { day, polls, sleepUntil (ISO), started (false until play starts), endedId }
 */
export function shouldPoll(match, state, now) {
  if (!match) return { poll: false, why: "no Test in progress" };
  if (state.endedId === match.matchId) return { poll: false, why: "Test finished, waiting for the daily job to lock it in" };
  if (state.sleepUntil && Date.parse(state.sleepUntil) > now.getTime()) return { poll: false, why: "overnight, play resumes later" };
  const today = now.toISOString().slice(0, 10);
  if (state.day === today && (state.polls ?? 0) >= POLL_CAP_PER_DAY) return { poll: false, why: "daily poll cap reached" };
  if (state.started === false && now.getUTCMinutes() >= 10) return { poll: false, why: "play not started, checking hourly" };
  return { poll: true, why: "play in progress" };
}

/** The next state after a poll of the scorecard (`data` is the API's match data). */
export function nextState(state, match, data, now) {
  const today = now.toISOString().slice(0, 10);
  const next = { ...state, day: today, polls: (state.day === today ? state.polls ?? 0 : 0) + 1, lastError: undefined };
  next.started = !!data.matchStarted;
  if (data.matchEnded) next.endedId = match.matchId;
  else if (/stumps/i.test(data.status ?? "")) next.sleepUntil = new Date(now.getTime() + 12 * HOUR).toISOString(); // play never resumes within 12h
  else next.sleepUntil = undefined;
  return next;
}

/** Back off after an API error; a daily-limit error sleeps for an hour. */
export function afterError(state, message, now) {
  const limited = /hits today|limit/i.test(message);
  return { ...state, lastError: message.slice(0, 120), sleepUntil: limited ? new Date(now.getTime() + HOUR).toISOString() : state.sleepUntil };
}
