import { useEffect, useState } from "react";
import { FEED_URL, type Feed } from "./lib/liveFeed";

const EVERY_MS = 2 * 60 * 1000;

/** The latest live reading from the Worker: fetched when the page opens, then every 2 minutes while it is visible. Failures are ignored (the page falls back to the data it was built with). */
export function useLiveFeed(): Feed | null {
  const [feed, setFeed] = useState<Feed | null>(null);
  useEffect(() => {
    let stop = false;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch(FEED_URL, { cache: "no-cache" });
        if (res.ok && !stop) setFeed(await res.json());
      } catch {
        /* offline or the feed is down: keep what we have */
      }
    };
    load();
    const t = setInterval(load, EVERY_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);
  return feed;
}
