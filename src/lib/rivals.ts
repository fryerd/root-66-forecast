// The batsmen Root can be set against on the chart page. `key` matches the key in src/data/history.json.
export const RIVALS = [
  { key: "tendulkar", name: "Tendulkar" },
  { key: "kohli", name: "Kohli" },
] as const;
export type RivalKey = (typeof RIVALS)[number]["key"];
export const DEFAULT_RIVAL: RivalKey = "tendulkar";
export const isRival = (k: string | null): k is RivalKey => RIVALS.some((r) => r.key === k);
export const rivalName = (k: RivalKey) => RIVALS.find((r) => r.key === k)!.name;

/** Shown greyed out in the picker until their data is added, in the order they will be built. */
export const COMING_SOON = ["Pietersen", "Smith", "Williamson", "Brook", "Ponting", "Kallis"] as const;
