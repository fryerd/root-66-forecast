import type { Fixture } from "./projection";

// The Cloudflare Worker that keeps Root's runs so far, refreshed every 10 minutes while a Test is in play (see /worker).
export const FEED_URL = "https://root66-live.dyniolfryer.workers.dev/live.json";
export const FEED_STALE_MS = 36 * 3600 * 1000;

export interface Feed {
  matchId: string;
  venue?: string;
  fetchedAt: string; // ISO time of the last reading
  started: boolean;
  ended: boolean;
  live: Fixture["live"] | null; // null = Root has not batted yet
}

const isFeed = (x: unknown): x is Feed =>
  !!x && typeof x === "object" && typeof (x as Feed).matchId === "string" && typeof (x as Feed).fetchedAt === "string" && "live" in (x as object);

/** Put the latest live reading on its fixture, if it is newer than the data baked into the site and still fresh. */
export function applyFeed(fixtures: Fixture[], feed: unknown, committedAsOf: number, now = Date.now()): Fixture[] {
  if (!isFeed(feed)) return fixtures;
  const at = Date.parse(feed.fetchedAt);
  if (!Number.isFinite(at) || at < committedAsOf || now - at > FEED_STALE_MS) return fixtures;
  return fixtures.map((f) => {
    if (f.played || (f as { final?: boolean }).final || (f as { matchId?: string }).matchId !== feed.matchId) return f;
    const { live: _old, ...rest } = f;
    return feed.live ? { ...rest, live: feed.live } : rest;
  });
}
