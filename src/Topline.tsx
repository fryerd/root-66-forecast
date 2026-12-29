/** The Ceefax-style header line: page number and author on the left in white, the last update on the right in yellow. */
export default function Topline({ asOf }: { asOf: string }) {
  return (
    <div className="topline">
      <span>
        P66{" "}
        <a className="byline" href="https://substack.com/home/post/p-230474508" target="_blank" rel="noopener noreferrer">
          @FRYERD
        </a>
      </span>
      <span className="y">As of {asOf}</span>
    </div>
  );
}
