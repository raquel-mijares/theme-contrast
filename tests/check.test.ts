import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkPair, checkPairs } from "../src/check.js";
import type { TextSize } from "../src/contrast.js";

const tokens = JSON.parse(readFileSync(new URL("./fixtures/basic.tokens.json", import.meta.url), "utf8"));

describe("checkPair", () => {
  it("reports the ratio and AA/AAA results for two token paths", () => {
    const result = checkPair(tokens, "color.text", "color.background");
    expect(result).toMatchObject({ foreground: "color.text", background: "color.background", size: "normal", aa: false, aaa: false });
    expect(result.ratio).toBeCloseTo(4.48, 2);
  });

  it("passes the same pair as large text at AA", () => {
    expect(checkPair(tokens, "color.text", "color.background", "large")).toMatchObject({ size: "large", aa: true, aaa: false });
  });

  it("gives the same ratio when foreground and background are swapped", () => {
    const forward = checkPair(tokens, "color.text", "color.background");
    const swapped = checkPair(tokens, "color.background", "color.text");
    expect(swapped.ratio).toBe(forward.ratio);
  });

  it("rejects a text size it does not know instead of failing the pair silently", () => {
    expect(() => checkPair(tokens, "color.text", "color.background", "Large" as TextSize)).toThrow(
      'color.text on color.background: size must be "normal" or "large", not "Large"',
    );
  });

  it("names the missing token when a path is wrong", () => {
    expect(() => checkPair(tokens, "color.text", "color.surface")).toThrow("Token not found: color.surface");
  });
});

describe("checkPairs", () => {
  it("checks every pair in order, each with its own text size", () => {
    const results = checkPairs(tokens, [
      { foreground: "color.text", background: "color.background" },
      { foreground: "color.text", background: "color.background", size: "large" },
    ]);
    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({ size: "normal", aa: false });
    expect(results[1]).toMatchObject({ size: "large", aa: true });
  });

  it("returns an empty list when there are no pairs", () => {
    expect(checkPairs(tokens, [])).toEqual([]);
  });

  it("throws and names the path when one pair has a broken token", () => {
    expect(() =>
      checkPairs(tokens, [
        { foreground: "color.text", background: "color.background" },
        { foreground: "color.muted", background: "color.background" },
      ]),
    ).toThrow("color.gone");
  });
});
