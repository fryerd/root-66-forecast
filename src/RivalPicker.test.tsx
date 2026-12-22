import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import RivalPicker from "./RivalPicker";
import { RIVALS } from "./lib/rivals";

describe("RivalPicker", () => {
  const html = renderToString(<RivalPicker current="tendulkar" onPick={() => {}} onClose={() => {}} />);
  it("offers every batsman we have data for, and shows which is current", () => {
    for (const r of RIVALS) expect(html).toContain(r.name);
    expect(html).toContain("Showing");
  });
  it("has nothing greyed out or 'coming soon'", () => {
    expect(html).not.toContain("Coming soon");
    expect(html).not.toMatch(/<button[^>]*disabled/);
  });
});
