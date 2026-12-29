// Daily data job. Reads src/data/*.json, asks CricketData.org (api.cricapi.com) for updates, writes them back.
//   node scripts/update-data.mjs            live run (needs CRICKETDATA_API_KEY in the environment)
//   node scripts/update-data.mjs --offline  read the cached responses in .cache/ instead (no API hits)
// The key is only ever read from the environment and is never logged.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { TRACKED, extractInnings, addLive, keepKnownInnings } from "./live-innings.mjs";

const OFFLINE = process.argv.includes("--offline");
const KEY = process.env.CRICKETDATA_API_KEY;
const ROOT_ID = "1ee41e9e-e219-4df2-9861-2360b28bb307";
const MAX_HITS = 40;
const rootPath = new URL("../src/data/root.json", import.meta.url);
const fixPath = new URL("../src/data/fixtures.json", import.meta.url);
const livePath = new URL("../src/data/live.json", import.meta.url);
const historyPath = new URL("../src/data/history.json", import.meta.url);
const cachePath = (n) => new URL(`../.cache/${n}.json`, import.meta.url);
const root = JSON.parse(readFileSync(rootPath, "utf8"));
const fixtures = JSON.parse(readFileSync(fixPath, "utf8"));
let hits = 0;

const memo = new Map(); // a response fetched once this run is reused, so it never costs a second hit
async function api(endpoint, params, cacheName) {
  if (memo.has(cacheName)) return memo.get(cacheName);
  const out = await fetchApi(endpoint, params, cacheName);
  memo.set(cacheName, out);
  return out;
}
async function fetchApi(endpoint, params, cacheName) {
  if (OFFLINE) {
    if (!existsSync(cachePath(cacheName))) return null;
    return JSON.parse(readFileSync(cachePath(cacheName), "utf8"));
  }
  if (!KEY) throw new Error("CRICKETDATA_API_KEY is not set");
  if (++hits > MAX_HITS) throw new Error("hit budget exceeded");
  const qs = new URLSearchParams({ apikey: KEY, ...params });
  const res = await fetch(`https://api.cricapi.com/v1/${endpoint}?${qs}`);
  if (!res.ok) throw new Error(`${endpoint}: HTTP ${res.status}`);
  const json = await res.json();
  if (json.status !== "success") {
    const err = new Error(`${endpoint}: ${json.reason ?? json.status}`);
    err.rateLimited = /hits today|limit/i.test(json.reason ?? "");
    throw err;
  }
  return json;
}

const isoDay = (s) => (s ?? "").slice(0, 10);
const dayDiff = (a, b) => Math.abs((Date.parse(a) - Date.parse(b)) / 86400000);
const isTest = (m) => /\bTest\b/i.test(m.name) && !/\b(ODI|T20)/i.test(m.name);
const city = (venue) => {
  const parts = (venue ?? "").split(",").map((x) => x.trim());
  return parts.length > 1 ? parts[parts.length - 1] : parts[0];
};
const today = new Date().toISOString().slice(0, 10);
const cutoff = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
const touched = new Set();
const seriesLists = new Map(); // series id -> its match list, as fetched in step 1
let changed = false;

// 1. Find England men's Test series we don't know yet, plus refresh the ones we do.
const knownSeries = new Set(fixtures.map((f) => f.seriesId).filter(Boolean));
const search = await api("series", { search: "England" }, "series-england");
const wanted = new Set(knownSeries);
for (const s of search?.data ?? []) {
  const mens = !/(women|lions|\bA\b|U19|under)/i.test(s.name);
  if (mens && s.test > 0 && /\bEngland\b/.test(s.name) && /^\d{4}-/.test(s.startDate ?? "") && s.startDate >= cutoff) wanted.add(s.id);
}
// The series the first fixtures came from
if (fixtures.length && !wanted.size) wanted.add("93247670-a816-4dde-a282-be0e867e3d26");

for (const id of wanted) {
  const info = await api("series_info", { id }, id === "93247670-a816-4dde-a282-be0e867e3d26" ? "series-sa" : `series-${id}`);
  seriesLists.set(id, info?.data?.matchList ?? []);
  for (const m of info?.data?.matchList ?? []) {
    if (!isTest(m) || !m.teams?.includes("England")) continue;
    const date = isoDay(m.dateTimeGMT ?? m.date);
    let fx = fixtures.find((f) => f.matchId === m.id) ?? fixtures.find((f) => dayDiff(f.date, date) <= 2 && !touched.has(f));
    if (!fx && date < today) continue; // never invent past Tests
    if (!fx) {
      fx = {
        date,
        opponent: m.teams.find((t) => t !== "England") ?? "TBC",
        venue: city(m.venue),
        note: "",
        played: false,
      };
      fixtures.push(fx);
      console.log(`+ new Test: ${date} v ${fx.opponent}, ${fx.venue}`);
      changed = true;
    }
    touched.add(fx);
    for (const [k, v] of [["matchId", m.id], ["seriesId", id], ["date", date]]) {
      if (fx[k] !== v) {
        if (k === "date" && fx.date) console.log(`~ ${fx.venue}: date ${fx.date} -> ${v}`);
        fx[k] = v;
        changed = true;
      }
    }
    fx.matchEnded = !!m.matchEnded;
  }
}
fixtures.sort((a, b) => a.date.localeCompare(b.date));

// 2. For finished Tests, read Root's innings from the scorecard (live scorecards lag, so only trust finished ones).
for (const fx of fixtures) {
  if (!fx.matchId || !fx.matchEnded || fx.final) continue;
  const sc = await api("match_scorecard", { id: fx.matchId }, `scorecard-${fx.matchId}`);
  const data = sc?.data;
  if (!data?.matchEnded) continue;
  const entries = [];
  for (const inn of data.scorecard ?? []) {
    for (const b of inn.batting ?? []) if (b.batsman?.id === ROOT_ID) entries.push(b);
  }
  if (!entries.length) {
    console.warn(`! ${fx.venue}: finished but Root not in the scorecard, left as is`);
    continue;
  }
  if (entries.some((b) => /^batting$/i.test(b["dismissal-text"] ?? ""))) {
    console.warn(`! ${fx.venue}: match ended but the scorecard still shows Root "batting" (not updated yet), will retry tomorrow`);
    continue;
  }
  const notOutFlag = (b) => /not out|batting/i.test(b["dismissal-text"] ?? "") || b.dismissal === "not out";
  const innings = [entries[0]?.r ?? 0, entries[1]?.r ?? 0];
  const notOut = [entries[0] ? notOutFlag(entries[0]) : false, entries[1] ? notOutFlag(entries[1]) : false];
  const balls = entries.map((b) => Number(b.b));
  delete fx.live;
  Object.assign(fx, { played: true, final: true, actualRuns: innings[0] + innings[1], innings, notOut, battedInnings: entries.length });
  if (balls.every((n) => Number.isFinite(n) && n > 0)) fx.balls = balls; // for the strike-rate chart
  console.log(`✓ ${fx.venue}: Root ${innings.join(" & ")} (final)`);
  changed = true;
}

// 2b. Tests in progress: keep Root's runs so far on the fixture (innings he has finished, plus the one he is batting in).
//     This is display-only: career totals still change only when a Test has finished (step 3).
for (const fx of fixtures) {
  if (!fx.matchId || fx.played || fx.final || fx.matchEnded || fx.date > today) continue;
  const sc = await api("match_scorecard", { id: fx.matchId }, `scorecard-${fx.matchId}`);
  const data = sc?.data;
  if (!data?.matchStarted || data.matchEnded) continue;
  const got = extractInnings(data.scorecard, ["joe root"], { live: true, scores: data.score });
  const fromApi = {
    innings: [0, 1].map((k) => (got.status === "ok" ? got.innings[k]?.[0] ?? null : null)),
    notOut: [0, 1].map((k) => got.status === "ok" && !!got.innings[k]?.[1]),
    batting: got.status === "ok" ? got.batting : null,
  };
  const merged = keepKnownInnings(fx.live, fromApi); // never lose an innings we already hold
  const next = merged.innings.some((r) => r !== null) ? { ...merged, status: data.status ?? "" } : undefined; // undefined: he has not batted yet
  if (JSON.stringify(fx.live) !== JSON.stringify(next)) {
    if (next) fx.live = next;
    else delete fx.live;
    console.log(`~ ${fx.venue}: Root so far ${next ? next.innings.map((r, k) => (r === null ? "-" : r + (next.notOut[k] ? "*" : ""))).join(" & ") : "yet to bat"}`);
    changed = true;
  }
}

// 3. Career totals = baseline before the first tracked Test + every played Test we hold.
const played = fixtures.filter((f) => f.played);
const totals = played.reduce(
  (t, f) => {
    const n = f.battedInnings ?? 2;
    t.runs += f.actualRuns;
    t.innings += n;
    t.notOuts += f.notOut.slice(0, n).filter(Boolean).length;
    return t;
  },
  { runs: root.baseline.runs, innings: root.baseline.innings, notOuts: root.baseline.notOuts },
);
if (root.careerRuns !== totals.runs || root.innings !== totals.innings || root.notOuts !== totals.notOuts) {
  Object.assign(root, { careerRuns: totals.runs, innings: totals.innings, notOuts: totals.notOuts });
  changed = true;
}

// 4. Live catch-up for the other batsmen on the chart page (Brook, Smith, Williamson). Their history comes from Cricsheet
//    (src/data/history.json); here we add every finished Test since then to src/data/live.json, straight from the scorecards.
const live = existsSync(livePath) ? JSON.parse(readFileSync(livePath, "utf8")) : {};
const history = JSON.parse(readFileSync(historyPath, "utf8"));
live.skipped ??= {}; // matches a player was not in (checked once, never fetched again)
const lastDate = (key) => [...(history[key] ?? []), ...(live[key] ?? [])].reduce((d, e) => (e[0] > d ? e[0] : d), "0000-00-00");
const slug = (t) => t.toLowerCase().replace(/\s+/g, "-");
let liveChanged = false;

async function seriesMatchLists(team, since) {
  if (team === "England") return [...seriesLists.values()]; // already read in step 1
  const from = new Date(Date.parse(since) - 21 * 86400000).toISOString().slice(0, 10);
  const ids = new Set();
  for (let page = 0, total = 1; page < 2 && page * 25 < total && !ids.size; page++) { // a 2nd page only if the 1st had no current series
    const res = await api("series", { search: team, offset: page * 25 }, `series-${slug(team)}-${page}`);
    total = res?.info?.totalRows ?? 0;
    for (const s of res?.data ?? []) {
      const mens = !/(women|lions|\bA\b|U19|under)/i.test(s.name);
      if (mens && s.test > 0 && s.name.includes(team) && /^\d{4}-/.test(s.startDate ?? "") && s.startDate >= from && s.startDate <= today) ids.add(s.id);
    }
  }
  const lists = [];
  for (const id of ids) lists.push((await api("series_info", { id }, `series-${id}`))?.data?.matchList ?? []);
  return lists;
}

try {
for (const team of new Set(Object.values(TRACKED).map((t) => t.team))) {
  const keys = Object.keys(TRACKED).filter((k) => TRACKED[k].team === team);
  const since = keys.map(lastDate).reduce((a, b) => (a < b ? a : b));
  for (const list of await seriesMatchLists(team, since)) {
    for (const m of list) {
      const date = isoDay(m.dateTimeGMT ?? m.date);
      if (!isTest(m) || !m.teams?.includes(team) || !m.matchEnded || date <= since || date > today) continue;
      for (const key of keys) {
        if (date <= lastDate(key) || (live[key] ?? []).some((e) => e[4] === m.id) || (live.skipped[key] ?? []).includes(m.id)) continue;
        const sc = await api("match_scorecard", { id: m.id }, `scorecard-${m.id}`);
        if (!sc?.data?.matchEnded) continue;
        const got = extractInnings(sc.data.scorecard, TRACKED[key].names);
        if (got.status === "pending") {
          console.warn(`! ${key} ${m.name}: scorecard still shows him "batting", will retry tomorrow`);
          continue;
        }
        if (got.status === "none") {
          (live.skipped[key] ??= []).push(m.id);
          console.log(`- ${key}: not in ${date} ${m.name} (did not play), noted`);
          liveChanged = true;
          continue;
        }
        const opp = m.teams.find((t) => t !== team) ?? "";
        const entry = [date, got.innings, opp, city(m.venue), m.id];
        live[key] ??= [];
        if (addLive(live[key], (history[key] ?? []).map((e) => e[0]), entry)) {
          console.log(`✓ ${key}: ${date} v ${opp}, ${city(m.venue)}: ${got.innings.map((i) => (i ? i[0] + (i[1] ? "*" : "") : "-")).join(" & ")}`);
          liveChanged = true;
        }
      }
    }
  }
}
} catch (e) {
  // The other batsmen are a bonus: never lose Root's results over them. Keep what we found and carry on tomorrow.
  console.warn(`! live catch-up stopped early (${e.rateLimited ? "API daily limit reached" : e.message}); kept what was found, will retry tomorrow`);
}

if (changed || liveChanged || !OFFLINE) {
  if (!OFFLINE) {
    root.asOf = new Date().toISOString(); // time of this successful check
    root.source = "CricketData.org via daily update";
  }
  const strip = ({ matchEnded, ...f }) => f; // matchEnded is transient
  writeFileSync(fixPath, JSON.stringify(fixtures.map(strip), null, 2) + "\n");
  writeFileSync(rootPath, JSON.stringify(root, null, 2) + "\n");
  writeFileSync(livePath, JSON.stringify(live) + "\n");
  console.log(`${changed ? "Updated" : "Checked, no new results"}. Career ${root.careerRuns} runs, ${root.innings} inns, ${root.notOuts} NO. API hits: ${hits}.`);
} else {
  console.log(`No changes. API hits: ${hits}.`);
}
