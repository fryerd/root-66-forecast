import { useEffect, useRef } from "react";
import { COMING_SOON, RIVALS, type RivalKey } from "./lib/rivals";

interface Props {
  current: RivalKey;
  onPick: (k: RivalKey) => void;
  onClose: () => void;
}

/** A modal: who should Root be set against? Available batsmen first, then the greyed-out "coming soon" ones. */
export default function RivalPicker({ current, onPick, onClose }: Props) {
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
        aria-label="Compare Root with"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        <h2>Compare Root with</h2>
        <div className="modalbody">
          {RIVALS.map((r) => (
            <button key={r.key} className="pick" aria-pressed={r.key === current} onClick={() => onPick(r.key)}>
              <span>{r.name}</span>
              {r.key === current && <span className="soon">Showing</span>}
            </button>
          ))}
          {COMING_SOON.map((n) => (
            <button key={n} className="pick" disabled>
              <span>{n}</span>
              <span className="soon">Coming soon</span>
            </button>
          ))}
          <button className="bigback modalclose" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
