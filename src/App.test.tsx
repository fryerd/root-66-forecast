import { beforeAll, describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import fixtures from "./data/fixtures.json";

const text = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("main page", () => {
  let html = "";
  beforeAll(async () => {
    // the page reads the link from the address bar when it first renders
    (globalThis as unknown as { window: unknown }).window = { location: { hash: "", pathname: "/" } };
    const App = (await import("./App")).default;
    html = renderToString(<App />);
  });

  it("lists upcoming Tests only: Johannesburg has moved to the Past page, Centurion is Test 1", () => {
    const t = text(html);
    expect(t).not.toContain("Johannesburg");
    const rows = html.split('role="row"').slice(2); // after the table head
    expect(rows[0]).toContain("Centurion");
    expect(text(rows[0])).toMatch(/^\s*>?\s*1 /); // numbered 1
  });
  it("shows Root's innings so far in Centurion, actual for innings he has finished", () => {
    const live = (fixtures as { venue: string; live?: { innings: (number | null)[] } }[]).find((f) => f.venue === "Centurion")?.live;
    const row = text(html.split('role="row"').slice(2)[0]);
    for (const r of live?.innings ?? []) if (r !== null) expect(row).toContain(String(r));
  });
  it("has the Ceefax-style top line: page and author in white, the last update in yellow", () => {
    const t = text(html);
    expect(t).toContain("P66 @FRYERD");
    expect(html).toContain('href="https://substack.com/home/post/p-230474508"');
    expect(html).toContain('rel="noopener noreferrer"'); // opens in a new tab
    expect(t).toMatch(/As of \d\d:\d\d \w{3} \d{1,2} \w{3}/);
  });
  it("has a Past key and no NaN", () => {
    expect(html).toContain("Past");
    expect(html).not.toContain("NaN");
  });
});
