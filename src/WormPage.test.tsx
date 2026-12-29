import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import WormPage from "./WormPage";
import history from "./data/history.json";
import fixtureData from "./data/fixtures.json";
import { buildAverageSeries, buildSeries, buildStrikeSeries, fixtureInns, withLive, type History, type Inn } from "./lib/worm";
import live from "./data/live.json";
import { RIVALS } from "./lib/rivals";

const played = (fixtureData as { played?: boolean; actualRuns?: number }[]).filter((f) => f.played).map((f) => f.actualRuns ?? 0);
const fcInns: Inn[][] = Array(16).fill([[51, 0], [51, 0]]);
const playedInns = (fixtureData as { played?: boolean }[]).filter((f) => f.played).map((f) => fixtureInns(f as Parameters<typeof fixtureInns>[0]));
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("WormPage", () => {
  for (const r of RIVALS) {
    it(`draws Root v ${r.name} with the right name, a picker and no NaN`, () => {
      const series = buildSeries(withLive(history as unknown as History, live), played, Array(16).fill(102), r.key);
      const avg = buildAverageSeries(withLive(history as unknown as History, live), playedInns, fcInns, r.key);
      const sr = buildStrikeSeries(withLive(history as unknown as History, live), playedInns, r.key);
      const html = renderToString(<WormPage series={series} avg={avg} sr={sr} metric="runs" onMetric={() => {}} rival={r.key} onRival={() => {}} asOf="13:44 Mon 21 Dec" onBack={() => {}} />);
      const t = text(html);
      expect(t).toContain(`Root v ${r.name}`);
      expect(t).not.toContain("Root Avg"); // the green forecast line is gone from this chart
      expect(html).not.toContain("NaN");
      expect(html).toContain("Change who Root is compared with"); // the name in the title opens the picker
      expect((html.match(/<polyline/g) ?? []).length).toBe(2);
    });
  }

  it("shows the average chart: Average button, flat dotted Tests 1-10, averages with two decimals, no NaN", () => {
    const series = buildSeries(withLive(history as unknown as History, live), played, Array(16).fill(102), "tendulkar");
    const avg = buildAverageSeries(withLive(history as unknown as History, live), playedInns, fcInns, "tendulkar");
    const sr = buildStrikeSeries(withLive(history as unknown as History, live), playedInns, "tendulkar");
    const html = renderToString(<WormPage series={series} avg={avg} sr={sr} metric="avg" onMetric={() => {}} rival="tendulkar" onRival={() => {}} asOf="13:44 Mon 21 Dec" onBack={() => {}} />);
    const t = text(html);
    expect(t).toContain("Average ▾");
    expect(t).toContain("flat dotted line");
    expect(t).toMatch(/\d\d\.\d\d/);
    expect(html).not.toContain("NaN");
    expect((html.match(/<polyline/g) ?? []).length).toBe(4); // 2 flat + 2 solid
  });

  it("shows the strike-rate chart: button says Strike rate, rates with two decimals, no NaN", () => {
    const h = withLive(history as unknown as History, live);
    const series = buildSeries(h, played, [], "kohli");
    const html = renderToString(<WormPage series={series} avg={buildAverageSeries(h, playedInns, [], "kohli")} sr={buildStrikeSeries(h, playedInns, "kohli")} metric="sr" onMetric={() => {}} rival="kohli" onRival={() => {}} asOf="13:44 Mon 21 Dec" onBack={() => {}} />);
    const t = text(html);
    expect(t).toContain("Strike rate ▾");
    expect(t).toMatch(/Root \d\d\.\d\d/);
    expect(html).not.toContain("NaN");
  });
});
