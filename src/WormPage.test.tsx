import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import WormPage from "./WormPage";
import history from "./data/history.json";
import fixtureData from "./data/fixtures.json";
import { buildSeries, withLive, type History } from "./lib/worm";
import live from "./data/live.json";
import { RIVALS } from "./lib/rivals";

const played = (fixtureData as { played?: boolean; actualRuns?: number }[]).filter((f) => f.played).map((f) => f.actualRuns ?? 0);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("WormPage", () => {
  for (const r of RIVALS) {
    it(`draws Root v ${r.name} with the right name, a picker and no NaN`, () => {
      const series = buildSeries(withLive(history as unknown as History, live), played, Array(16).fill(102), r.key);
      const html = renderToString(<WormPage series={series} rival={r.key} onRival={() => {}} perInnings={51} asOf="13:44 Mon 21 Dec" onBack={() => {}} />);
      const t = text(html);
      expect(t).toContain(`Root v ${r.name}`);
      expect(t).toMatch(/Root Avg ~\s?51/);
      expect(html).not.toContain("NaN");
      expect(html).toContain("Change who Root is compared with"); // the name in the title opens the picker
      expect((html.match(/<polyline/g) ?? []).length).toBe(3);
    });
  }
});
