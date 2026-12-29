# When will Joe Root pass Sachin?

## A note from the author

"Root 66 Forecast" is a silly tool I made whilst watching England v South Africa. I keep wanting to know when Joe Root is likely to pass Tendulkar's record of Test match runs, which depends on the fixtures coming up and Root's form. It's just a simple slider with a teletext / Ceefax UI. The slider changes what you think Joe Root's average will be in his upcoming Tests, and it shows you which game he'd be likely to pass Tendulkar in, if he averaged that.

When I made this, some of England's fixtures hadn't been announced, but in theory it should update automatically when they are. E.g. after the Ashes series, there's likely a 5-match series in India, which is where he's currently likely to break the record. There are also a couple of hidden Easter eggs if you click around.

Go well!

---

*Everything else below is written by an AI agent.*

A free tool to forecast when Root will overtake Sachin Tendulkar as Test cricket's leading run-scorer. At Root's current average of ~51, it will take him about 30 innings to go past Tendulkar. But if he has a productive 2027, where might he pass the world record?

## 👉 [**Try it live: fryerd.github.io/root-66-forecast**](https://fryerd.github.io/root-66-forecast/)

## What it is

A small, mobile-first forecast toy. Root needs 1,477 more Test runs to pass Sachin Tendulkar's record of 15,921. Drag the slider for the runs you expect him to score, per innings or per Test. The page works out which upcoming Test he passes the record in.

- A fixtures table shows the running total, Test by Test, up to the passing Test.
- Tap Edit to override individual innings.
- Share a forecast by copying the link. It holds your slider and edits.
- Styled as an old teletext page.
- Tap the progress bar and stats to open the **career chart**: Root's runs against another batsman's, Test by Test. Hover or tap any point to compare them. Tap the batsman's name in the title to switch between Tendulkar, Kohli, Smith, Williamson and Brook. Past Test numbers are actual; future ones are Root's forecast.
- Tap a completed Test to see Root's **past innings**, 10 Tests a page, back to his debut.

## Tech stack

- **App:** Vite, React 18 and TypeScript. It's a static site with no backend.
- **Tests:** Vitest, covering the projection maths, the chart maths, the data merge, the scorecard reader and a render check of each page.
- **Data:** CricketData.org API, called only by a scheduled job, plus Cricsheet for career history (see below).
- **Automation:** a GitHub Actions workflow runs twice a day (08:00 and 20:00 UTC, though GitHub can start it a few hours late) and on every push. It refreshes the stats with `scripts/update-data.mjs`, commits any changes, then tests, builds and deploys.
- **Hosting:** GitHub Pages. There are no servers and no recurring costs.

The API key is stored only as the repo secret `CRICKETDATA_API_KEY`. It never reaches the browser.

## Run it locally

```sh
npm install
npm run dev     # http://localhost:5173
npm test
```

## Where the data comes from

All data is in `src/data/`.

| File | What | Kept up to date by |
|---|---|---|
| `root.json`, `fixtures.json` | Root's career totals and England's Test fixtures and scores | the daily job |
| `history.json` | Every Test of each batsman's career up to a cut-off, one entry per Test | `scripts/build-history.py`, run by hand |
| `live.json` | Brook's, Smith's and Williamson's Tests since the history ends | the daily job |

- **History.** Tendulkar's comes from a per-innings CSV (it pre-dates Cricsheet). Everyone else is built from [Cricsheet](https://cricsheet.org/downloads/) ball-by-ball Tests, which covers Dec 2001 onward. Run `python3 -I scripts/build-history.py <tendulkar_csv> <cricsheet_tests_dir>`.
- **Check new players' totals** against their known career (Tests, runs, innings, not outs) before adding them. Cricsheet can be missing Tests: it has 101 of Pietersen's 104, so he was left out.
- **Live catch-up.** The daily job reads finished scorecards for the players still playing and adds their new Tests to `live.json`. The app merges it with `history.json`, and if Cricsheet later has the same Test, Cricsheet wins. It stops quietly if the API's daily limit is hit, so Root's results never depend on it.
- **Add a batsman.** Add them to `PLAYERS` in `scripts/build-history.py` and to `RIVALS` in `src/lib/rivals.ts`. If they are still playing, also add them to `TRACKED` in `scripts/live-innings.mjs`.

## Live updates during a Test: tried, switched off

I built a small Cloudflare Worker (`worker/`) that read the live scorecard every 10 minutes. It is **switched off and not deployed**. The free API updates the team score live but freezes the individual batsmen's list mid-innings, so it could never show a batsman's score ticking up. The best it did was show a finished innings a few hours sooner than the twice-daily job. That wasn't worth the extra account, the API hits and the moving parts. The code is kept in `worker/` in case a better data source turns up; its notes are in `worker/README.md`.

What remains: the twice-daily job records Root's finished innings in a Test in progress (and ignores a batter list that is clearly behind the team score), so a finished innings shows within about 12 hours.
