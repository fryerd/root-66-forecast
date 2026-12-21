import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import PastPage from "./PastPage";
import history from "./data/history.json";
import fixtureData from "./data/fixtures.json";
import type { HistoryTest } from "./lib/worm";
import type { PlayedFixture } from "./lib/past";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("PastPage", () => {
  const html = renderToString(
    <PastPage
      root={history.root as unknown as HistoryTest[]}
      fixtures={(fixtureData as unknown as PlayedFixture[]).filter((f) => f.played)}
      target={15921}
      asOf="13:44 Mon 21 Dec"
      onBack={() => {}}
    />,
  );
  it("opens on the newest Test (Johannesburg) with its two innings and the gap to Tendulkar", () => {
    const t = text(html);
    expect(t).toContain("Johannesburg");
    expect(t).toContain("19");
    expect(t).toContain("148*");
    expect(t).toContain("14,445");
    expect(t).toContain("-1,476");
    expect(t).toContain("Page 1 of 17");
    expect(t).not.toContain("NaN");
  });
  it("shows 10 Tests per page", () => {
    expect((html.match(/class="row"/g) ?? []).length).toBe(10);
  });
});
