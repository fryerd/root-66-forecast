// The batsmen Root can be set against on the chart page. `key` matches the key in src/data/history.json.
export const RIVALS = [
  { key: "tendulkar", name: "Tendulkar", active: false },
  { key: "kohli", name: "Kohli", active: false },
  { key: "smith", name: "Smith", active: true },
  { key: "williamson", name: "Williamson", active: true },
  { key: "brook", name: "Brook", active: true },
] as const; // active = still playing, so their line keeps growing (the daily job adds their new Tests to live.json)
export type RivalKey = (typeof RIVALS)[number]["key"];
export const DEFAULT_RIVAL: RivalKey = "tendulkar";
export const isRival = (k: string | null): k is RivalKey => RIVALS.some((r) => r.key === k);
export const rivalName = (k: RivalKey) => RIVALS.find((r) => r.key === k)!.name;
export const rivalActive = (k: RivalKey) => RIVALS.find((r) => r.key === k)!.active;

/** Shown greyed out in the picker until their data is added, in the order they will be built. */
export const COMING_SOON = ["Pietersen", "Ponting", "Kallis"] as const;
