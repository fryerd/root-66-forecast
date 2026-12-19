# When will Joe Root pass Sachin?

A free tool to forecast when Root will overtake Sachin Tendulkar as Test cricket's leading run-scorer. At Root's current average of ~51, it will take him about 30 innings to go past Tendulkar. But if he has a productive 2027, where might he pass the world record?

## 👉 [**Try it live: fryerd.github.io/root-66-forecast**](https://fryerd.github.io/root-66-forecast/)

## What it is

A small, mobile-first forecast toy. Root needs 1,477 more Test runs to pass Sachin Tendulkar's record of 15,921. Drag the slider for the runs you expect him to score, per innings or per Test. The page works out which upcoming Test he passes the record in.

- A fixtures table shows the running total, Test by Test, up to the passing Test.
- Tap Edit to override individual innings.
- Share a forecast by copying the link. It holds your slider and edits.
- Styled as an old teletext page.

## Tech stack

- **App:** Vite, React 18 and TypeScript. It's a static site with no backend.
- **Tests:** Vitest, covering the projection maths.
- **Data:** CricketData.org API, called only by a scheduled job.
- **Automation:** a GitHub Actions workflow runs daily (05:23 UTC) and on every push. It refreshes the stats with `scripts/update-data.mjs`, commits any changes, then tests, builds and deploys.
- **Hosting:** GitHub Pages. There are no servers and no recurring costs.

The API key is stored only as the repo secret `CRICKETDATA_API_KEY`. It never reaches the browser.

## Run it locally

```sh
npm install
npm run dev     # http://localhost:5173
npm test
```

Stats live in `src/data/` (`root.json` and `fixtures.json`).
