# When will Joe Root pass Tendulkar?

A small forecast toy. Drag the slider for Root's expected runs and see which Test he passes Tendulkar's 15,921 Test runs in.

- Static site: Vite + React + TypeScript, hosted on GitHub Pages.
- Stats refresh daily via a GitHub Action (`scripts/update-data.mjs`) using the CricketData.org API. The API key lives only in the repo secret `CRICKETDATA_API_KEY`.
- `npm run dev` to run locally, `npm test` for the tests.
