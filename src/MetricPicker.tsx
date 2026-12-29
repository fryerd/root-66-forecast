import { useEffect, useRef } from "react";
import type { Metric } from "./lib/worm";

interface Props {
  current: Metric;
  onPick: (m: Metric) => void;
  onClose: () => void;
}

const OPTIONS: { key: Metric; name: string }[] = [
  { key: "runs", name: "Runs" },
  { key: "avg", name: "Average" },
  { key: "sr", name: "Strike rate" },
];

/** A modal: what should the chart show? */
export default function MetricPicker({ current, onPick, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
  }, []);
  return (
    <div className="modalback" onClick={onClose}>
      <div
        ref={box}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Chart shows"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        <h2>Chart shows</h2>
        <div className="modalbody">
          {OPTIONS.map((r) => (
            <button key={r.key} className="pick" aria-pressed={r.key === current} onClick={() => onPick(r.key)}>
              <span>{r.name}</span>
              {r.key === current && <span className="soon">Showing</span>}
            </button>
          ))}
          <button className="bigback modalclose" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
