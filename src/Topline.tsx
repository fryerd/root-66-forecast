/** The Ceefax-style header line: page number and author on the left in white, the last update on the right in yellow. */
export default function Topline({ asOf }: { asOf: string }) {
  return (
    <div className="topline">
      <span>P66 @FRYERD</span>
      <span className="y">As of {asOf}</span>
    </div>
  );
}
