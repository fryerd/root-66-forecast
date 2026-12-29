import Topline from "./Topline";
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { AVG_FROM, avgLayout, layout, type AvgSeries, type Metric, type WormSeries } from "./lib/worm";
import { rivalActive, rivalName, type RivalKey } from "./lib/rivals";
import RivalPicker from "./RivalPicker";
import MetricPicker from "./MetricPicker";

const W = 358, H = 300, PL = 44, PR = 344, PT = 10, PB = 26;
const nf = new Intl.NumberFormat("en-GB");
const fx = (v: number) => (Math.round(v * 10) / 10).toString();

interface Props {
  series: WormSeries;
  avg: AvgSeries; // the same Tests as batting averages
  sr: AvgSeries; // ...and as strike rates
  metric: Metric;
  onMetric: (m: Metric) => void;
  rival: RivalKey; // who Root is set against
  onRival: (k: RivalKey) => void;
  asOf: string; // e.g. "13:44 Mon 21 Dec"
  onBack: () => void;
}

export default function WormPage({ series, avg: avgSeries, sr, metric, onMetric, rival, onRival, asOf, onBack }: Props) {
  const name = rivalName(rival);
  const target = series.rival[series.rival.length - 1]; // the rival's career total
  const [picking, setPicking] = useState(false);
  const [pickingMetric, setPickingMetric] = useState(false);
  const isAvg = metric !== "runs"; // average and strike rate share one chart: a rate by Test, drawn from Test 10
  const avg = metric === "sr" ? sr : avgSeries;
  const what = metric === "sr" ? "strike rate" : metric === "avg" ? "average" : "runs";
  const lo = isAvg ? AVG_FROM : 1; // the average is only read from Test 10 on
  const [picked, setPicked] = useState<number>(series.nowTests);
  const { xMax, yMax: runsMax, yTicks: runsTicks } = useMemo(() => layout({ ...series, forecast: [] }, target), [series, target]); // Root's forecast lives on the main page, not here
  const av = useMemo(() => avgLayout({ ...avg, forecast: [] }, 0), [avg]);
  const yMin = isAvg ? av.yMin : 0;
  const yMax = isAvg ? av.yMax : runsMax;
  const yTicks = isAvg ? av.yTicks : runsTicks;
  const sx = (n: number) => PL + ((PR - PL) * n) / xMax;
  const sy = (v: number) => PT + (H - PT - PB) * (1 - (v - yMin) / (yMax - yMin));
  const xTicks = useMemo(() => {
    const out: number[] = [];
    for (let n = 0; n <= xMax; n += 50) out.push(n);
    return out;
  }, [xMax]);

  const line = useMemo(() => {
    const pts = (vals: number[], from = 0) => vals.map((v, i) => `${fx(sx(from + i))},${fx(sy(v))}`).join(" ");
    if (isAvg) {
      const nn = (v: (number | null)[], from: number) => v.slice(from).map((x) => x ?? 0);
      const flat = (v: number | null) => `${fx(sx(0))},${fx(sy(v ?? 0))} ${fx(sx(AVG_FROM))},${fx(sy(v ?? 0))}`;
      return {
        rival: pts(nn(avg.rival, AVG_FROM), AVG_FROM),
        root: pts(nn(avg.root, AVG_FROM), AVG_FROM),
        rivalFlat: flat(avg.rival[AVG_FROM]),
        rootFlat: flat(avg.root[AVG_FROM]),
      };
    }
    return {
      rival: pts(series.rival),
      root: pts(series.root),
      rivalFlat: "",
      rootFlat: "",
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, avg, isAvg, xMax, yMin, yMax]);

  const rivalEnd = series.rival.length - 1;
  const last = Math.min(Math.max(series.nowTests, rivalEnd), xMax); // as far as either player's career goes
  const n = Math.max(lo, Math.min(last, Math.round(picked)));
  const rivalAt = isAvg ? avg.rival[Math.min(n, rivalEnd)] : series.rival[Math.min(n, rivalEnd)];
  const rootAt = n > series.nowTests ? null : (isAvg ? avg.root[n] : series.root[n]) ?? null; // no Root figure for Tests he has not played
  const r = { n, rival: rivalAt ?? 0, rivalDone: n > rivalEnd, root: rootAt, gap: rootAt === null ? null : rootAt - (rivalAt ?? 0) };
  const show = (v: number | null) => (v === null ? "-" : isAvg ? v.toFixed(2) : nf.format(v));
  const rivalDot = { x: sx(r.n), y: sy(r.rival) };
  const rootDot = r.root === null ? null : { x: sx(r.n), y: sy(r.root) };

  const pick = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const n = Math.round(((e.clientX - box.left) / box.width) * xMax);
    setPicked(Math.max(lo, Math.min(last, n)));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1;
    if (e.key === "ArrowLeft") setPicked(Math.max(lo, r.n - step));
    else if (e.key === "ArrowRight") setPicked(Math.min(last, r.n + step));
    else return;
    e.preventDefault();
  };

  const gapText = r.gap === null ? "-" : isAvg ? `${r.gap >= 0 ? "+" : "-"}${Math.abs(r.gap).toFixed(2)}` : `${r.gap >= 0 ? "+" : "-"}${nf.format(Math.abs(r.gap))}`;
  const gapColour = r.gap === null ? "var(--w)" : r.gap >= 0 ? "var(--y)" : "var(--c)";

  return (
    <main className="wrap worm">
      <Topline asOf={asOf} />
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
          <svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke="var(--y)" strokeWidth="3" /></svg>
          Root
        </span>
        <span>
          <svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke="var(--c)" strokeWidth="3" /></svg>
          {name}
        </span>
        <button className="metricbtn" onClick={() => setPickingMetric(true)} aria-haspopup="dialog" aria-label={`Chart shows ${what}. Change what the chart shows`}>
          {what === "runs" ? "Runs" : what === "average" ? "Average" : "Strike rate"} ▾
        </button>
      </div>

      <section className="wread" aria-live="polite">
        <div className="wreadhead">
          <span>After Test {r.n}{r.n === series.nowTests ? " (now)" : ""}</span>
          <button className="nowkey" onClick={() => setPicked(series.nowTests)}>Now</button>
        </div>
        <div className="wrow">
          <span className="y">Root</span>
          <span>{show(r.root)}</span>
        </div>
        <div className="wrow">
          <span className="c">{name}</span>
          <span>{show(r.rival)}{r.rivalDone ? ` (${rivalActive(rival) ? "latest Test" : "career end"}, ${rivalEnd} Tests)` : ""}</span>
        </div>
        <div className="wrow">
          <span>Difference</span>
          <span style={{ color: gapColour }}>{gapText}</span>
        </div>
      </section>


      <div className="chartbox" tabIndex={0} role="group" aria-label={`Career ${what} by Tests played. Use the left and right arrow keys to compare any Test.`} onKeyDown={key}>
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Career ${what} after each Test for ${name} and Root`}>
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={PL} y1={sy(v)} x2={PR} y2={sy(v)} stroke="#1f3f3f" strokeWidth="1" shapeRendering="crispEdges" />
              <text x={PL - 6} y={sy(v) + 5} fill="var(--c)" textAnchor="end">{isAvg ? v : `${v / 1000}K`}</text>
            </g>
          ))}
          {xTicks.map((n) => (
            <g key={n}>
              <line x1={sx(n)} y1={H - PB} x2={sx(n)} y2={H - PB + 5} stroke="var(--c)" strokeWidth="1" />
              <text x={sx(n)} y={H - 6} fill="var(--c)" textAnchor="middle">{n}</text>
            </g>
          ))}
          <line x1={PL} y1={sy(yMin)} x2={PR} y2={sy(yMin)} stroke="var(--c)" strokeWidth="2" shapeRendering="crispEdges" />
          <line x1={PL} y1={PT} x2={PL} y2={sy(yMin)} stroke="var(--c)" strokeWidth="2" shapeRendering="crispEdges" />
          {!isAvg && (
            <>
              <line x1={PL} y1={sy(target)} x2={PR} y2={sy(target)} stroke="var(--w)" strokeWidth="1" strokeDasharray="4 4" shapeRendering="crispEdges" />
              <text x={PL + 4} y={sy(target) - 6} fill="var(--w)">{nf.format(target)}</text>
            </>
          )}
          {isAvg && <polyline points={line.rivalFlat} fill="none" stroke="var(--c)" strokeWidth="3" strokeDasharray="2 5" strokeLinecap="round" />}
          {isAvg && <polyline points={line.rootFlat} fill="none" stroke="var(--y)" strokeWidth="3" strokeDasharray="2 5" strokeLinecap="round" />}
          <polyline points={line.rival} fill="none" stroke="var(--c)" strokeWidth="3" strokeLinejoin="miter" />
          <polyline points={line.root} fill="none" stroke="var(--y)" strokeWidth="3" strokeLinejoin="miter" />
          <line x1={rivalDot.x} y1={PT} x2={rivalDot.x} y2={H - PB} stroke="var(--w)" strokeWidth="1" strokeDasharray="2 3" shapeRendering="crispEdges" />
          <circle cx={rivalDot.x} cy={rivalDot.y} r="5" fill="var(--c)" stroke="#000" strokeWidth="2" />
          {rootDot && <circle cx={rootDot.x} cy={rootDot.y} r="5" fill="var(--y)" stroke="#000" strokeWidth="2" />}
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


      {isAvg && <p className="wnote">Tests 1 to {AVG_FROM} are too few innings to mean much, so they are drawn as a flat dotted line.</p>}

      <button className="bigback" onClick={onBack}>Back</button>

      {pickingMetric && (
        <MetricPicker
          current={metric}
          onPick={(m) => {
            onMetric(m);
            setPickingMetric(false);
          }}
          onClose={() => setPickingMetric(false)}
        />
      )}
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
