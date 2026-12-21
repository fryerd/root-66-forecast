import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import RivalPicker from "./RivalPicker";
import { COMING_SOON } from "./lib/rivals";

describe("RivalPicker", () => {
  const html = renderToString(<RivalPicker current="tendulkar" onPick={() => {}} onClose={() => {}} />);
  it("offers Tendulkar and Kohli, and shows which is current", () => {
    expect(html).toContain("Tendulkar");
    expect(html).toContain("Kohli");
    expect(html).toContain("Showing");
  });
  it("greys out everyone else with 'Coming soon' and they cannot be tapped", () => {
    expect((html.match(/Coming soon/g) ?? []).length).toBe(COMING_SOON.length);
    expect((html.match(/<button[^>]*disabled/g) ?? []).length).toBe(COMING_SOON.length);
    for (const n of COMING_SOON) expect(html).toContain(n);
  });
});
