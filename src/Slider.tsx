type Props = {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  label: string;
  /** Test number he passes Tendulkar in at the current value, if any */
  passN: number | null;
};

const THUMB = 18; // px, must match .slider input thumb width in styles.css
const TICK_EVERY = 10; // runs

/** Slider with a live bubble over the thumb (value + the Test he passes in) and a marker every 10 runs. */
export default function Slider({ value, min, max, step, onChange, label, passN }: Props) {
  const pos = (v: number) => `calc(${(v - min) / (max - min)} * (100% - ${THUMB}px) + ${THUMB / 2}px)`;
  const ticks: number[] = [];
  for (let t = Math.ceil(min / TICK_EVERY) * TICK_EVERY; t <= max; t += TICK_EVERY) ticks.push(t);
  return (
    <div className="slider">
      <div className="bubble" style={{ left: pos(value) }} aria-hidden="true">
        <b>{value}</b>
        <span>{passN ? `Test ${passN}` : "never"}</span>
      </div>
      <div className="ticks" aria-hidden="true">
        {ticks.map((t) => (
          <i key={t} className={t % 50 === 0 ? "major" : ""} style={{ left: pos(t) }} />
        ))}
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="scale c" aria-hidden="true">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}
