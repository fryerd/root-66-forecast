import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { layout, maxTests, readoutAt, type WormSeries } from "./lib/worm";
import { rivalActive, rivalName, type RivalKey } from "./lib/rivals";
import RivalPicker from "./RivalPicker";

const W = 358, H = 300, PL = 44, PR = 344, PT = 10, PB = 26;
const nf = new Intl.NumberFormat("en-GB");
const fx = (v: number) => (Math.round(v * 10) / 10).toString();

interface Props {
  series: WormSeries;
  rival: RivalKey; // who Root is set against
  onRival: (k: RivalKey) => void;
  perInnings: number; // the forecast dial, in runs per innings
  asOf: string; // e.g. "13:44 Mon 21 Dec"
  onBack: () => void;
}

export default function WormPage({ series, rival, onRival, perInnings, asOf, onBack }: Props) {
  const name = rivalName(rival);
  const target = series.rival[series.rival.length - 1]; // the rival's career total
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<number>(series.nowTests);
  const { xMax, yMax, yTicks, shown } = useMemo(() => layout(series, target), [series, target]);
  const sx = (n: number) => PL + ((PR - PL) * n) / xMax;
  const sy = (v: number) => PT + (H - PT - PB) * (1 - v / yMax);
  const xTicks = useMemo(() => {
    const out: number[] = [];
    for (let n = 0; n <= xMax; n += 50) out.push(n);
    return out;
  }, [xMax]);

  const line = useMemo(() => {
    const pts = (vals: number[], from = 0) => vals.map((v, i) => `${fx(sx(from + i))},${fx(sy(v))}`).join(" ");
    return {
      rival: pts(series.rival),
      root: pts(series.root),
      fore: pts([series.root[series.nowTests], ...shown], series.nowTests),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, shown, xMax, yMax]);

  const last = Math.min(maxTests(series), xMax); // never past the drawn chart
  const r = readoutAt(series, picked);
  const rivalEnd = series.rival.length - 1;
  const rivalDot = { x: sx(r.n), y: sy(r.rival) };
  const rootDot = { x: sx(r.n), y: sy(r.root) };

  const pick = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const n = Math.round(((e.clientX - box.left) / box.width) * xMax);
    setPicked(Math.max(1, Math.min(last, n)));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1;
    if (e.key === "ArrowLeft") setPicked(Math.max(1, r.n - step));
    else if (e.key === "ArrowRight") setPicked(Math.min(last, r.n + step));
    else return;
    e.preventDefault();
  };

  const gapColour = r.gap >= 0 ? "var(--y)" : "var(--c)";

  return (
    <main className="wrap worm">
      <div className="topline">
        <span className="y">As of {asOf}</span>
      </div>
      <header className="titlebar wormbar">
        <button className="backarrow" onClick={onBack} aria-label="Back">
          <svg width="24" height="20" viewBox="0 0 28 24" aria-hidden="true">
            <path d="M26 12H4M12 3L3 12l9 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
          </svg>
        </button>
        <h1>
          Root v{" "}
          <button className="rivalname" onClick={() => setPicking(true)} aria-haspopup="dialog" aria-label={`Root v ${name}. Change who Root is compared with`}>
            {name} <span aria-hidden="true">▾</span>
          </button>
        </h1>
      </header>

      <div className="wkey">
        <span>
          <svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke="var(--c)" strokeWidth="3" /></svg>
          {name}
        </span>
        <span>
          <svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke="var(--y)" strokeWidth="3" /></svg>
          Root
        </span>
        <span>
          <svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke="var(--g)" strokeWidth="3" strokeDasharray="2 5" /></svg>
          Root Avg ~{perInnings}
        </span>
      </div>

      <div className="chartbox" tabIndex={0} role="group" aria-label="Career runs by Tests played. Use the left and right arrow keys to compare any Test." onKeyDown={key}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Career runs after each Test for {name} and Root, with Root's forecast">
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={PL} y1={sy(v)} x2={PR} y2={sy(v)} stroke="#1f3f3f" strokeWidth="1" shapeRendering="crispEdges" />
              <text x={PL - 6} y={sy(v) + 5} fill="var(--c)" textAnchor="end">{v / 1000}K</text>
            </g>
          ))}
          {xTicks.map((n) => (
            <g key={n}>
              <line x1={sx(n)} y1={H - PB} x2={sx(n)} y2={H - PB + 5} stroke="var(--c)" strokeWidth="1" />
              <text x={sx(n)} y={H - 6} fill="var(--c)" textAnchor="middle">{n}</text>
            </g>
          ))}
          <line x1={PL} y1={sy(0)} x2={PR} y2={sy(0)} stroke="var(--c)" strokeWidth="2" shapeRendering="crispEdges" />
          <line x1={PL} y1={PT} x2={PL} y2={sy(0)} stroke="var(--c)" strokeWidth="2" shapeRendering="crispEdges" />
          <line x1={PL} y1={sy(target)} x2={PR} y2={sy(target)} stroke="var(--w)" strokeWidth="1" strokeDasharray="4 4" shapeRendering="crispEdges" />
          <text x={PL + 4} y={sy(target) - 6} fill="var(--w)">{nf.format(target)}</text>
          <polyline points={line.rival} fill="none" stroke="var(--c)" strokeWidth="3" strokeLinejoin="miter" />
          <polyline points={line.root} fill="none" stroke="var(--y)" strokeWidth="3" strokeLinejoin="miter" />
          <polyline points={line.fore} fill="none" stroke="var(--g)" strokeWidth="3" strokeDasharray="2 5" strokeLinecap="round" />
          <line x1={rootDot.x} y1={PT} x2={rootDot.x} y2={H - PB} stroke="var(--w)" strokeWidth="1" strokeDasharray="2 3" shapeRendering="crispEdges" />
          <circle cx={rivalDot.x} cy={rivalDot.y} r="5" fill="var(--c)" stroke="#000" strokeWidth="2" />
          <circle cx={rootDot.x} cy={rootDot.y} r="5" fill={r.isForecast ? "var(--g)" : "var(--y)"} stroke="#000" strokeWidth="2" />
          <rect
            x={PL}
            y={PT}
            width={PR - PL}
            height={H - PB - PT}
            fill="transparent"
            style={{ cursor: "crosshair", touchAction: "pan-y" }}
            onPointerMove={pick}
            onPointerDown={pick}
          />
        </svg>
      </div>

      <section className="wread" aria-live="polite">
        <div className="wreadhead">
          <span className="y">After Test {r.n}{r.n === series.nowTests ? " (now)" : ""}</span>
          <button className="nowkey" onClick={() => setPicked(series.nowTests)}>Now</button>
        </div>
        <div className="wrow">
          <span className="c">{name}</span>
          <span>{nf.format(r.rival)}{r.rivalDone ? ` (${rivalActive(rival) ? "latest Test" : "career end"}, ${rivalEnd} Tests)` : ""}</span>
        </div>
        <div className="wrow">
          <span style={{ color: r.isForecast ? "var(--g)" : "var(--y)" }}>{r.isForecast ? "Root (forecast)" : "Root"}</span>
          <span>{nf.format(r.root)}</span>
        </div>
        <div className="wrow">
          <span>Difference</span>
          <span style={{ color: gapColour }}>+{nf.format(Math.abs(r.gap))}</span>
        </div>
      </section>

      <button className="bigback" onClick={onBack}>Back</button>

      {picking && (
        <RivalPicker
          current={rival}
          onPick={(k) => {
            onRival(k);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </main>
  );
}
