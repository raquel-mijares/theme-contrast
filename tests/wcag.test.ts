import { describe, expect, it } from "vitest";
import { contrastRatio, meetsWcag, type TextSize, type WcagLevel } from "../src/contrast.js";

describe("meetsWcag", () => {
  it("uses 4.5:1 for normal text and 3:1 for large text at AA", () => {
    expect(meetsWcag(4.5, "AA")).toBe(true);
    expect(meetsWcag(3, "AA", "large")).toBe(true);
    expect(meetsWcag(2.99, "AA", "large")).toBe(false);
  });

  it("uses 7:1 for normal text and 4.5:1 for large text at AAA", () => {
    expect(meetsWcag(6.99, "AAA")).toBe(false);
    expect(meetsWcag(7, "AAA")).toBe(true);
    expect(meetsWcag(4.5, "AAA", "large")).toBe(true);
  });

  it("rejects a level or text size it does not know instead of returning false", () => {
    expect(() => meetsWcag(21, "aa" as WcagLevel)).toThrow('level must be "AA" or "AAA", not "aa"');
    expect(() => meetsWcag(21, "AA", "Large" as TextSize)).toThrow('size must be "normal" or "large", not "Large"');
    expect(() => meetsWcag(21, "AA", "toString" as TextSize)).toThrow('not "toString"');
  });

  it("rejects a ratio that cannot be a contrast ratio instead of returning false", () => {
    expect(() => meetsWcag(Number.NaN, "AA")).toThrow("ratio must be a contrast ratio from 1 to 21, not NaN");
    expect(() => meetsWcag(0.5, "AA")).toThrow("not 0.5");
    expect(() => meetsWcag(450, "AA")).toThrow("not 450");
    expect(() => meetsWcag("4.5" as unknown as number, "AA")).toThrow("not 4.5");
  });

  it("accepts the full range from identical colors to black on white", () => {
    expect(meetsWcag(contrastRatio([0, 0, 0], [0, 0, 0]), "AA")).toBe(false);
    expect(meetsWcag(contrastRatio([0, 0, 0], [1, 1, 1]), "AAA")).toBe(true);
  });

  it("does not round up a ratio that is just under the threshold", () => {
    const gray = 0x77 / 255;
    const ratio = contrastRatio([gray, gray, gray], [1, 1, 1]);
    expect(ratio.toFixed(1)).toBe("4.5");
    expect(meetsWcag(ratio, "AA")).toBe(false);
  });
});
