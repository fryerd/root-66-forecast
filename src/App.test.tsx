import { beforeAll, describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";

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
  it("shows Root's 46 so far in Centurion's 1st innings, with a forecast for the 2nd", () => {
    const row = html.split('role="row"').slice(2)[0];
    expect(text(row)).toMatch(/Centurion[^]*\b46\b[^]*\b5\d\b/);
  });
  it("has a Past key and no NaN", () => {
    expect(html).toContain("Past");
    expect(html).not.toContain("NaN");
  });
});
