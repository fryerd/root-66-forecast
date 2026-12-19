export type CardData = {
  passLabel: string; // "Passes Tendulkar in 12 Tests"
  headline: string; // "The Oval" or "In 29 innings"
  whenLine: string; // "29 Jul 2027 v Australia (Ashes 5)" or "Opposition TBC"
  inningsLine: string; // "in the 2nd innings"
  forecastLine: string; // "51 runs per innings"
  average: string; // "50.86"
  required: string; // "1,477"
  site: string; // "fryerd.github.io/root-66-forecast"
};

const W = 1080;
const H = 1350;
const C = { y: "#ffff00", c: "#00ffff", g: "#00ff00", b: "#0000ff", w: "#ffffff" };

/** Draws the teletext-style share image and returns it as a PNG. */
export async function makeCard(d: CardData): Promise<Blob> {
  try {
    await document.fonts.load('64px "VT323"');
  } catch {
    /* fall back to monospace */
  }
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const x = cv.getContext("2d")!;
  const font = (px: number) => `${px}px "VT323", ui-monospace, Menlo, monospace`;
  const text = (s: string, px: number, color: string, y: number, align: CanvasTextAlign = "left", maxW = W - 120) => {
    let size = px;
    x.font = font(size);
    const t = s.toUpperCase();
    while (x.measureText(t).width > maxW && size > 24) {
      size -= 4;
      x.font = font(size);
    }
    x.fillStyle = color;
    x.textAlign = align;
    x.textBaseline = "alphabetic";
    x.fillText(t, align === "center" ? W / 2 : align === "right" ? W - 60 : 60, y);
  };

  x.fillStyle = "#000";
  x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(255,255,255,.035)";
  for (let y = 0; y < H; y += 3) x.fillRect(0, y, W, 1);

  x.fillStyle = C.b;
  x.fillRect(60, 60, W - 120, 150);
  text("Root v Tendulkar", 112, C.g, 168, "left", W - 180);
  x.fillStyle = C.b;

  text(d.passLabel, 62, C.g, 330);
  text(d.headline, 210, C.y, 540);
  text(d.whenLine, 56, C.w, 640);
  text(d.inningsLine, 56, C.c, 710);

  x.fillStyle = C.g;
  x.fillRect(60, 790, W - 120, 4);

  const row = (label: string, value: string, y: number) => {
    text(label, 56, C.c, y);
    text(value, 56, C.y, y, "right", 560);
  };
  row("My forecast", d.forecastLine, 880);
  row("Root's average", d.average, 960);
  row("Runs required", d.required, 1040);

  x.fillStyle = C.y;
  x.fillRect(0, H - 150, W, 150);
  text("Make your own forecast", 48, "#000", H - 90, "center");
  text(d.site, 56, "#000", H - 36, "center");

  return await new Promise<Blob>((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png"));
}

/** Uses the phone's share sheet when it can take a file, otherwise downloads the PNG. */
export async function shareImage(blob: Blob, text: string, url: string): Promise<"shared" | "downloaded"> {
  const file = new File([blob], "root-v-tendulkar.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text, url });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "shared"; // user closed the sheet
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return "downloaded";
}
