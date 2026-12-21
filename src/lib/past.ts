// The Past fixtures list: every Test Root has played, newest first, 10 to a page.
import type { HistoryTest } from "./worm";

export interface PastInn {
  runs: number;
  notOut: boolean;
}
export interface PastTest {
  n: number; // Root's Test number (1 = Nagpur 2012)
  date: string;
  opponent: string;
  venue: string;
  inn: [PastInn | null, PastInn | null]; // null = did not bat
  total: number; // Root's career runs after this Test
}
export interface PlayedFixture {
  date: string;
  opponent: string;
  venue: string;
  played?: boolean;
  innings?: [number, number];
  notOut?: [boolean, boolean];
  battedInnings?: number;
}

export const PER_PAGE = 10;

/** History (to the end of the baseline) followed by Tests played since, oldest first, numbered from 1. */
export function buildPast(root: HistoryTest[], fixtures: PlayedFixture[]): PastTest[] {
  const out: PastTest[] = [];
  let total = 0;
  const add = (date: string, opponent: string, venue: string, inn: [PastInn | null, PastInn | null]) => {
    total += (inn[0]?.runs ?? 0) + (inn[1]?.runs ?? 0);
    out.push({ n: out.length + 1, date, opponent, venue, inn, total });
  };
  for (const [date, innings, opponent, venue] of root) {
    const slot = (k: number): PastInn | null => (innings[k] ? { runs: innings[k]![0], notOut: innings[k]![1] === 1 } : null);
    add(date, opponent ?? "", venue ?? "", [slot(0), slot(1)]);
  }
  for (const f of fixtures.filter((x) => x.played)) {
    const batted = f.battedInnings ?? 2;
    const slot = (k: number): PastInn | null =>
      k < batted && f.innings ? { runs: f.innings[k], notOut: !!f.notOut?.[k] } : null;
    add(f.date, f.opponent, f.venue, [slot(0), slot(1)]);
  }
  return out;
}

export const pageCount = (tests: PastTest[]) => Math.max(1, Math.ceil(tests.length / PER_PAGE));

/** Page 0 is the newest 10 Tests; each row list is newest first. */
export function pageRows(tests: PastTest[], page: number): PastTest[] {
  const hi = tests.length - page * PER_PAGE;
  return tests.slice(Math.max(0, hi - PER_PAGE), Math.max(0, hi)).reverse();
}
