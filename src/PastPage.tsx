import { useMemo, useState } from "react";
import { buildPast, pageCount, pageRows, type PastInn, type PastTest, type PlayedFixture } from "./lib/past";
import type { HistoryTest } from "./lib/worm";

const nf = new Intl.NumberFormat("en-GB");
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmtDate = (iso: string) => dateFmt.format(new Date(iso + "T00:00:00Z"));
const inn = (i: PastInn | null) => (i ? `${i.runs}${i.notOut ? "*" : ""}` : "–");

interface Props {
  root: HistoryTest[];
  fixtures: PlayedFixture[];
  target: number;
  asOf: string; // e.g. "13:44 Mon 21 Dec"
  onBack: () => void;
}

export default function PastPage({ root, fixtures, target, asOf, onBack }: Props) {
  const tests = useMemo(() => buildPast(root, fixtures), [root, fixtures]);
  const pages = pageCount(tests);
  const [page, setPage] = useState(0); // 0 = the newest 10 Tests
  const rows: PastTest[] = pageRows(tests, page);

  return (
    <main className="wrap worm past">
      <div className="topline">
        <span className="y">As of {asOf}</span>
      </div>
      <header className="titlebar wormbar">
        <button className="backarrow" onClick={onBack} aria-label="Back">
          <svg width="24" height="20" viewBox="0 0 28 24" aria-hidden="true">
            <path d="M26 12H4M12 3L3 12l9 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
          </svg>
        </button>
        <h1>Root past innings</h1>
      </header>

      <div className="pastnav">
        <button className="pastkey" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>Prev</button>
        <span className="y">Page {page + 1} of {pages}</span>
        <button className="pastkey" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Next</button>
      </div>

      <div className="table" role="table">
        <div className="row head" role="row">
          <div />
          <div />
          <div className="runs">1st</div>
          <div className="runs">2nd</div>
          <div className="after">Total</div>
        </div>
        {rows.map((t) => (
          <div key={t.n} className="row" role="row">
            <div className="num">{t.n}</div>
            <div className="what">
              <strong>{t.opponent}</strong>
              <small>{t.venue} · {fmtDate(t.date)}</small>
            </div>
            <div className="runs">{inn(t.inn[0])}</div>
            <div className="runs">{inn(t.inn[1])}</div>
            <div className="after">
              {nf.format(t.total)}
              <small>{`${t.total >= target ? "+" : "-"}${nf.format(Math.abs(target - t.total))}`}</small>
            </div>
          </div>
        ))}
      </div>

      <button className="bigback" onClick={onBack}>Back</button>
    </main>
  );
}
