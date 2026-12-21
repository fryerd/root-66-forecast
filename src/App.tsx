import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import rootData from "./data/root.json";
import fixtureData from "./data/fixtures.json";
import Slider from "./Slider";
import WormPage from "./WormPage";
import PastPage from "./PastPage";
import type { RivalKey } from "./lib/rivals";
import historyData from "./data/history.json";
import liveData from "./data/live.json";
import { buildSeries, withLive, type History, type HistoryTest } from "./lib/worm";
import type { PlayedFixture } from "./lib/past";
import { makeCard, shareImage } from "./shareCard";
import { decodeState, encodeState, project, type DialMode, type Fixture, type Row, type View } from "./lib/projection";

// Default scenario: Root keeps scoring at his current Test average, rounded to a whole run (51 per innings).
const careerAverage = rootData.careerRuns / (rootData.innings - rootData.notOuts);
const DEFAULT_DIAL = 2 * Math.round(careerAverage); // dial is runs per Test
const DEFAULT_MODE: DialMode = "innings";
const fixtures = fixtureData as Fixture[];
const nf = new Intl.NumberFormat("en-GB");
const fmtDate = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const asOf = new Date(rootData.asOf);
const asOfTime = asOf.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const asOfDay = asOf.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
const average = careerAverage.toFixed(2);
// Image sharing is built but switched off while we work on it.
const SHOW_SHARE_IMAGE = false;

const RANGE = {
  test: { min: 5, max: 200, step: 5, label: "Expected runs per Test" },
  innings: { min: 1, max: 100, step: 1, label: "Expected runs per innings" },
} as const;

export default function App() {
  const initial = useMemo(() => decodeState(window.location.hash, DEFAULT_DIAL, DEFAULT_MODE), []);
  const [dial, setDial] = useState(initial.dial); // always runs per Test
  const [mode, setMode] = useState<DialMode>(initial.mode);
  const [overrides, setOverrides] = useState<Record<string, number>>(initial.overrides);
  const [editing, setEditing] = useState(Object.keys(initial.overrides).length > 0);
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<View>(initial.view);
  const [rival, setRival] = useState<RivalKey>(initial.rival);
  const viewRef = useRef<View>(initial.view);
  const pushed = useRef(false); // true when the chart page was opened from inside the app (so Back can step back)
  useEffect(() => {
    const isDefault = dial === DEFAULT_DIAL && mode === DEFAULT_MODE && Object.keys(overrides).length === 0 && view === "main";
    const url = window.location.pathname + (isDefault ? "" : "#" + encodeState(dial, overrides, mode, view, rival));
    if (viewRef.current !== view) {
      history.pushState(null, "", url); // a new page: the browser's Back button returns to the forecast
      viewRef.current = view;
    } else {
      history.replaceState(null, "", url);
    }
  }, [dial, mode, overrides, view, rival]);
  useEffect(() => {
    const onPop = () => {
      const st = decodeState(window.location.hash, DEFAULT_DIAL, DEFAULT_MODE);
      const v = st.view;
      setRival(st.rival);
      viewRef.current = v;
      pushed.current = v !== "main";
      setView(v);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);
  const openPage = (v: View) => {
    pushed.current = true;
    setView(v);
  };
  const openWorm = () => openPage("worm");
  const closeWorm = () => {
    if (pushed.current) {
      history.back();
    } else {
      viewRef.current = "main"; // opened from a shared link: nothing to step back to, so just swap the page
      setView("main");
    }
  };

  const p = useMemo(
    () => project({ careerRuns: rootData.careerRuns, target: rootData.tendulkarRuns, fixtures, dial, overrides }),
    [dial, overrides],
  );

  const wormSeries = useMemo(
    () =>
      buildSeries(
        withLive(historyData as unknown as History, liveData),
        fixtures.filter((f) => f.played).map((f) => f.actualRuns ?? 0),
        p.rows.filter((r) => !r.played).map((r) => r.runs),
        rival,
      ),
    [p, rival],
  );

  // Display numbers count upcoming Tests from now (played Tests get a tick), so the header,
  // the passing line, the slider bubble and the highlighted row always agree.
  const dispN = useMemo(() => {
    let c = 0;
    return p.rows.map((r) => (r.played ? null : ++c));
  }, [p]);
  const passRow = p.passIndex >= 0 ? p.rows[p.passIndex] : null;
  const passFixture = passRow?.fixture ?? null;
  const passInnings = passRow
    ? passRow.after - passRow.runs + passRow.inn[0] > rootData.tendulkarRuns
      ? "1st"
      : "2nd"
    : null;
  // Innings still to bat until he passes (only used when the passing Test isn't scheduled yet)
  const inningsToGo = passRow
    ? p.rows.slice(0, p.passIndex).filter((x) => !x.played).length * 2 + (passInnings === "1st" ? 1 : 2)
    : 0;
  const needed = rootData.tendulkarRuns - rootData.careerRuns;
  const pct = Math.min(100, (rootData.careerRuns / rootData.tendulkarRuns) * 100);
  const nOverrides = Object.keys(overrides).length;

  const r = RANGE[mode];
  const sliderValue = mode === "test" ? dial : Math.round(dial / 2);

  const switchMode = (m: DialMode) => {
    if (m === mode) return;
    // keep the number sensible when moving between the two scales
    setDial((d) => (m === "innings" ? 2 * Math.max(1, Math.round(d / 2)) : Math.max(5, Math.round(d / 5) * 5)));
    setMode(m);
  };

  const setOverride = (key: string, v: number | null) =>
    setOverrides((o) => {
      const next = { ...o };
      if (v === null || Number.isNaN(v)) delete next[key];
      else next[key] = Math.max(0, Math.min(400, Math.round(v)));
      return next;
    });

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable: URL bar already holds the link */
    }
  };

  const [imgBusy, setImgBusy] = useState<"idle" | "busy" | "saved">("idle");
  const shareCard = async () => {
    if (!passRow) return;
    setImgBusy("busy");
    try {
      const blob = await makeCard({
        passLabel: `Passes Tendulkar in ${p.testsToGo} Tests`,
        headline: passFixture?.venue ?? `In ${inningsToGo} ${inningsToGo === 1 ? "inning" : "innings"}`,
        whenLine: passFixture
          ? `${fmtDate(passFixture.date)} ${passFixture.date.slice(0, 4)} v ${passFixture.opponent}${passFixture.note ? ` (${passFixture.note})` : ""}`
          : "Opposition TBC",
        inningsLine: `in the ${passInnings} innings`,
        forecastLine: mode === "test" ? `${dial} runs per Test` : `${Math.round(dial / 2)} runs per innings`,
        average,
        required: nf.format(needed + 1),
        site: window.location.host + window.location.pathname.replace(/\/$/, ""),
      });
      const result = await shareImage(blob, "When will Joe Root pass Tendulkar?", window.location.href);
      if (result === "downloaded") {
        setImgBusy("saved");
        setTimeout(() => setImgBusy("idle"), 1800);
        return;
      }
    } catch {
      /* image could not be made: leave the link share available */
    }
    setImgBusy("idle");
  };

  const innCell = (row: Row, k: 0 | 1) => {
    const val = row.inn[k];
    if (row.played) return <span>{val}{row.notOut[k] ? "*" : ""}</span>;
    const key = `${row.n}.${k + 1}`;
    if (editing)
      return (
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={400}
          aria-label={`Runs in innings ${k + 1} of Test ${row.n}`}
          className={row.overridden[k] ? "ovr" : ""}
          value={val}
          onChange={(e) => setOverride(key, e.target.value === "" ? null : Number(e.target.value))}
        />
      );
    return <span className={row.overridden[k] ? "ovr-text" : ""}>{val}</span>;
  };

  if (view === "past") {
    return (
      <PastPage
        root={historyData.root as unknown as HistoryTest[]}
        fixtures={fixtures.filter((f) => f.played) as unknown as PlayedFixture[]}
        target={rootData.tendulkarRuns}
        asOf={`${asOfTime} ${asOfDay}`}
        onBack={closeWorm}
      />
    );
  }

  if (view === "worm") {
    return (
      <WormPage
        series={wormSeries}
        rival={rival}
        onRival={setRival}
        perInnings={Math.round(dial / 2)}
        asOf={`${asOfTime} ${asOfDay}`}
        onBack={closeWorm}
      />
    );
  }

  return (
    <main className="wrap">
      <div className="col">
      <div className="topline">
        <span className="y">
          As of {asOfTime} {asOfDay}
        </span>
      </div>
      <header className="titlebar">
        <h1>Root v Tendulkar</h1>
      </header>
      <a
        className="statslink"
        href={"#" + encodeState(dial, overrides, mode, "worm", rival)}
        onClick={(e) => {
          e.preventDefault();
          openWorm();
        }}
        aria-label="Open the Root v Tendulkar career chart"
      >
      <div className="progress">
        <div className="bar" role="progressbar" aria-label="Progress to Tendulkar's total" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <div style={{ width: pct + "%" }} />
        </div>
        <div className="legend c">
          <span>{nf.format(rootData.careerRuns)} runs</span>
          <span>{nf.format(rootData.tendulkarRuns)} Tendulkar</span>
        </div>
      </div>

      <section className="block">
        <dl className="stats">
          <div>
            <dt>Test Runs</dt>
            <dd>{nf.format(rootData.careerRuns)}</dd>
          </div>
          <div>
            <dt>Runs required</dt>
            <dd>{nf.format(needed + 1)}</dd>
          </div>
          <div>
            <dt>Test Average</dt>
            <dd>{average}</dd>
          </div>
        </dl>
      </section>
      </a>

      <section className="block" aria-live="polite">
        <div className="g">{passRow ? `Passes Tendulkar in ${p.testsToGo} ${p.testsToGo === 1 ? "Test" : "Tests"}` : `Not within ${p.rows.length} Tests`}</div>
        <h2 className="venue">{passRow
            ? passFixture?.venue ?? `In ${inningsToGo} ${inningsToGo === 1 ? "inning" : "innings"}`
            : "Not in sight"}</h2>
        {passRow && (
          <>
            {passFixture ? (
              <div className="w">
                {fmtDate(passFixture.date)} {passFixture.date.slice(0, 4)} v {passFixture.opponent}
                {passFixture.note ? ` (${passFixture.note})` : ""}
              </div>
            ) : (
              <div className="w">Opposition TBC</div>
            )}
            <div className="c">in the {passInnings} innings</div>
          </>
        )}
      </section>

      <section className="block dial">
        <div className="g">Forecast Root&apos;s average</div>
        <Slider
          value={sliderValue}
          min={r.min}
          max={r.max}
          step={r.step}
          label={r.label}
          passN={passRow ? p.testsToGo : null}
          onChange={(v) => setDial(mode === "test" ? v : 2 * v)}
        />
        <div className="c">{r.label}</div>
        <div className="seg" role="group" aria-label="What the dial controls">
          <button
            className={mode === "innings" ? "on" : ""}
            aria-pressed={mode === "innings"}
            onClick={() => switchMode("innings")}
          >
            Per innings
          </button>
          <button className={mode === "test" ? "on" : ""} aria-pressed={mode === "test"} onClick={() => switchMode("test")}>
            Per Test
          </button>
        </div>
      </section>
      </div>
      <div className="col side">
      <section>
        <div className="fixbar">
          <span>Upcoming fixtures</span>
          <span className="keys">
            {nOverrides > 0 && (
              <button
                className="editkey reset"
                onClick={() => {
                  setOverrides({});
                  setEditing(false);
                }}
                aria-label="Reset edited scores"
              >
                Reset
              </button>
            )}
            {mode === "innings" && (
              <button className="editkey" onClick={() => setEditing((e) => !e)} aria-pressed={editing} aria-label="Edit innings">
                {editing ? "Done" : "Edit"}
              </button>
            )}
          </span>
        </div>
        <div className={`table${mode === "test" ? " single" : ""}`} role="table">
          <div className="row head" role="row">
            <div />
            <div />
            {mode === "innings" ? (
              <>
                <div className="runs">1st</div>
                <div className="runs">2nd</div>
              </>
            ) : (
              <div className="runs">Runs</div>
            )}
            <div className="after">Total</div>
          </div>
          {p.rows.map((row, i) => (
            <div
              key={row.n}
              className={`row${row.passes ? " pass" : ""}${row.played ? " done pastlink" : ""}`}
              role="row"
              {...(row.played
                ? { tabIndex: 0, onClick: () => openPage("past"), onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPage("past"); } } }
                : {})}
            >
              <div className="num">{row.played ? "✓" : dispN[i]}</div>
              <div className="what">
                <strong>{row.fixture ? row.fixture.opponent : "Not yet announced"}</strong>
                <small>
                  {row.fixture ? `${row.fixture.venue} · ${fmtDate(row.fixture.date)}` : "TBC"}
                  {row.fixture?.note ? ` · ${row.fixture.note}` : ""}
                </small>
              </div>
              {mode === "innings" ? (
                <>
                  <div className="runs">{innCell(row, 0)}</div>
                  <div className="runs">{innCell(row, 1)}</div>
                </>
              ) : (
                <div className="runs">
                  <span className={row.overridden[0] || row.overridden[1] ? "ovr-text" : ""}>{row.runs}</span>
                </div>
              )}
              <div className="after">
                {nf.format(row.after)}
                <small>{row.toGo < 0 ? `+${-row.toGo}` : `${nf.format(row.toGo)} to go`}</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer>
        {SHOW_SHARE_IMAGE ? (
          <div className="shares">
            <button className="share" onClick={shareCard} disabled={!passRow || imgBusy === "busy"}>
              {imgBusy === "busy" ? "Making image…" : imgBusy === "saved" ? "Image saved" : "Share as image"}
            </button>
            <button className="share alt" onClick={share}>
              {copied ? "Link copied" : "Copy link"}
            </button>
          </div>
        ) : (
          <button className="share" onClick={share}>
            {copied ? "Link copied" : "Share this forecast"}
          </button>
        )}
      </footer>
      </div>
    </main>
  );
}
