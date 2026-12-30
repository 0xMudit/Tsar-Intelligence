import type { Row } from "./data";
export const picture = /\.(jpe?g|png|webp|bmp|gif|avif)$/i;
function color(r: number, g: number, b: number) {
  const max = Math.max(r, g, b),
    span = max - Math.min(r, g, b);
  if (max < 35) return "black";
  if (span < 25) return max > 228 ? "white" : "gray";
  const hue =
    ((max === r
      ? (g - b) / span
      : max === g
        ? 2 + (b - r) / span
        : 4 + (r - g) / span) *
      60 +
      360) %
    360;
  return hue < 16 || hue >= 340
    ? "red"
    : hue < 44
      ? max < 165
        ? "brown"
        : "orange"
      : hue < 70
        ? "yellow"
        : hue < 160
          ? "green"
          : hue < 193
            ? "cyan"
            : hue < 257
              ? "blue"
              : hue < 292
                ? "purple"
                : "pink";
}
export async function readPicture(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const { width: w, height: h } = bitmap;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1600 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let text: string | null = null;
    if (Math.min(canvas.width, canvas.height) >= 40)
      text = await window.tsar
        .recognize(canvas.toDataURL("image/png").split(",")[1])
        .catch(() => null);
    canvas.width = canvas.height = 48;
    ctx.drawImage(bitmap, 0, 0, 48, 48);
    const pixels = ctx.getImageData(0, 0, 48, 48).data;
    const colors = new Map<string, number>();
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 64) continue;
      const c = color(pixels[i], pixels[i + 1], pixels[i + 2]);
      colors.set(c, (colors.get(c) || 0) + 1);
    }
    const top = [...colors]
      .sort((a, b) => b[1] - a[1])
      .filter(([, n]) => n >= 50)
      .slice(0, 3)
      .map(([c]) => c);
    const rows: Row[] = [
      {
        at: "Image",
        text:
          w +
          " × " +
          h +
          " px · " +
          (w === h ? "square" : w > h ? "landscape" : "portrait") +
          (top.length ? " · main colors " + top.join(", ") : ""),
      },
    ];
    if (text) rows.push({ at: "Recognized text", text });
    return {
      rows,
      note: text
        ? "Windows OCR may misread text. Check the original."
        : text === null
          ? "Text recognition unavailable."
          : "No text detected.",
    };
  } finally {
    bitmap.close();
  }
}
