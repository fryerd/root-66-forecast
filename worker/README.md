# Live-score Worker: switched off

A Cloudflare Worker that polled the live England scorecard every 10 minutes and served Root's runs so far at `/live.json`.
**Not deployed, and nothing in the site uses it.** It was removed on 29 Dec 2026 because the free API freezes the batsmen's list during an innings, so the numbers were never live. See the main README.

To bring it back: `cd worker && npx wrangler login && npx wrangler deploy`, then give it the API key with
`printf %s "$CRICKETDATA_API_KEY" | npx wrangler secret put CRICKETDATA_API_KEY`, and re-add a page that reads `/live.json`
(the old one is in the git history: `src/useLiveFeed.ts` and `src/lib/liveFeed.ts`, before commit "Retire the live-feed Worker").
