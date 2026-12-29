// Cloudflare Worker: every 10 minutes while an England Test is in play, read its live scorecard and keep Root's
// runs so far. The site loads /live.json from here, so a visitor never costs an API hit and updates need no rebuild.
// The API key is the Worker secret CRICKETDATA_API_KEY and never leaves the Worker.
import { extractInnings } from "../scripts/live-innings.mjs";
import { afterError, nextState, pickMatch, shouldPoll } from "./logic.mjs";

const FIXTURES_URL = "https://raw.githubusercontent.com/fryerd/root-66-forecast/main/src/data/fixtures.json";

async function poll(env, now) {
  const state = JSON.parse((await env.STORE.get("state")) ?? "{}");
  const fixtures = await (await fetch(FIXTURES_URL, { cf: { cacheTtl: 300 } })).json();
  const match = pickMatch(fixtures, now);
  const decision = shouldPoll(match, state, now);
  if (!decision.poll) return decision.why;
  try {
    const qs = new URLSearchParams({ apikey: env.CRICKETDATA_API_KEY, id: match.matchId });
    const res = await fetch(`https://api.cricapi.com/v1/match_scorecard?${qs}`);
    const json = await res.json();
    if (json.status !== "success") throw new Error(json.reason ?? `HTTP ${res.status}`);
    const data = json.data;
    const got = extractInnings(data.scorecard, ["joe root"], { live: true, scores: data.score });
    const live =
      got.status === "ok"
        ? {
            innings: [0, 1].map((k) => got.innings[k]?.[0] ?? null),
            notOut: [0, 1].map((k) => !!got.innings[k]?.[1]),
            batting: got.batting,
            status: data.status ?? "",
          }
        : null; // not batted yet
    const out = { matchId: match.matchId, venue: match.venue, fetchedAt: now.toISOString(), started: !!data.matchStarted, ended: !!data.matchEnded, live };
    await env.STORE.put("live", JSON.stringify(out));
    await env.STORE.put("state", JSON.stringify(nextState(state, match, data, now)));
    return `polled ${match.venue}: ${live ? live.innings.join(" & ") : "yet to bat"}`;
  } catch (e) {
    await env.STORE.put("state", JSON.stringify(afterError(state, String(e.message ?? e), now)));
    return `error: ${e.message}`;
  }
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(poll(env, new Date()).then((m) => console.log(m)));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = {
      "content-type": "application/json",
      "access-control-allow-origin": "*", // public data
      "cache-control": "public, max-age=60",
    };
    if (url.pathname === "/live.json") return new Response((await env.STORE.get("live")) ?? "{}", { headers });
    if (url.pathname === "/status") return new Response((await env.STORE.get("state")) ?? "{}", { headers: { ...headers, "cache-control": "no-store" } });
    return new Response("Root v Tendulkar live feed. See /live.json", { headers: { "content-type": "text/plain" } });
  },
};
