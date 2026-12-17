export type Rgb = readonly [number, number, number];

function linearize(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: Rgb): number {
  if (!rgb.every((channel) => Number.isFinite(channel) && channel >= 0 && channel <= 1)) {
    throw new Error(`channels must be numbers from 0 to 1 (divide 0-255 values by 255), not [${rgb.join(", ")}]`);
  }
  const [r, g, b] = rgb;
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

export type WcagLevel = "AA" | "AAA";
export type TextSize = "normal" | "large";

const MINIMUM_RATIO: Record<WcagLevel, Record<TextSize, number>> = {
  AA: { normal: 4.5, large: 3 },
  AAA: { normal: 7, large: 4.5 },
};

export function meetsWcag(ratio: number, level: WcagLevel, size: TextSize = "normal"): boolean {
  if (typeof ratio !== "number" || !(ratio >= 1 && ratio <= 21)) {
    throw new Error(`ratio must be a contrast ratio from 1 to 21, not ${String(ratio)}`);
  }
  if (!Object.hasOwn(MINIMUM_RATIO, level)) {
    throw new Error(`level must be "AA" or "AAA", not "${String(level)}"`);
  }
  if (!Object.hasOwn(MINIMUM_RATIO[level], size)) {
    throw new Error(`size must be "normal" or "large", not "${String(size)}"`);
  }
  return ratio >= MINIMUM_RATIO[level][size];
}
