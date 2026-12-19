// Daily data job. Reads src/data/*.json, asks CricketData.org (api.cricapi.com) for updates, writes them back.
//   node scripts/update-data.mjs            live run (needs CRICKETDATA_API_KEY in the environment)
//   node scripts/update-data.mjs --offline  read the cached responses in .cache/ instead (no API hits)
// The key is only ever read from the environment and is never logged.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const OFFLINE = process.argv.includes("--offline");
const KEY = process.env.CRICKETDATA_API_KEY;
const ROOT_ID = "1ee41e9e-e219-4df2-9861-2360b28bb307";
const MAX_HITS = 20;
const rootPath = new URL("../src/data/root.json", import.meta.url);
const fixPath = new URL("../src/data/fixtures.json", import.meta.url);
const cachePath = (n) => new URL(`../.cache/${n}.json`, import.meta.url);
const root = JSON.parse(readFileSync(rootPath, "utf8"));
const fixtures = JSON.parse(readFileSync(fixPath, "utf8"));
let hits = 0;

async function api(endpoint, params, cacheName) {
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
  if (json.status !== "success") throw new Error(`${endpoint}: ${json.reason ?? json.status}`);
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
  Object.assign(fx, { played: true, final: true, actualRuns: innings[0] + innings[1], innings, notOut, battedInnings: entries.length });
  console.log(`✓ ${fx.venue}: Root ${innings.join(" & ")} (final)`);
  changed = true;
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

if (changed || !OFFLINE) {
  if (!OFFLINE) {
    root.asOf = new Date().toISOString(); // time of this successful check
    root.source = "CricketData.org via daily update";
  }
  const strip = ({ matchEnded, ...f }) => f; // matchEnded is transient
  writeFileSync(fixPath, JSON.stringify(fixtures.map(strip), null, 2) + "\n");
  writeFileSync(rootPath, JSON.stringify(root, null, 2) + "\n");
  console.log(`${changed ? "Updated" : "Checked, no new results"}. Career ${root.careerRuns} runs, ${root.innings} inns, ${root.notOuts} NO. API hits: ${hits}.`);
} else {
  console.log(`No changes. API hits: ${hits}.`);
}
