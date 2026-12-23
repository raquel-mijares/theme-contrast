import { describe, expect, it } from "vitest";
import { convertLegacyTokens, type LegacyColor } from "../src/convert.js";
import { resolveColor } from "../src/tokens.js";

const returning = (colors: LegacyColor[]) => async () => colors;

describe("convertLegacyTokens", () => {
  it("turns hex colors into DTCG 2025.10 srgb colors", async () => {
    const tree = await convertLegacyTokens("", returning([
      { path: "color.white", value: "#ffffff" },
      { path: "color.ink", value: "#777" },
    ]));
    expect(tree).toEqual({
      color: {
        white: { $type: "color", $value: { colorSpace: "srgb", components: [1, 1, 1], hex: "#ffffff" } },
        ink: { $type: "color", $value: { colorSpace: "srgb", components: [0.4667, 0.4667, 0.4667], hex: "#777777" } },
      },
    });
  });

  it("keeps the original color as a lowercase six-digit hex fallback", async () => {
    const tree = await convertLegacyTokens("", returning([{ path: "color.brand", value: "#1A73E8" }]));
    expect(tree).toMatchObject({ color: { brand: { $value: { hex: "#1a73e8" } } } });
  });

  it("keeps aliases, and they resolve to the final color", async () => {
    const tree = await convertLegacyTokens("", returning([
      { path: "color.ink", value: "#000000" },
      { path: "color.text", value: "{color.ink}" },
    ]));
    expect(resolveColor(tree, "color.text")).toEqual([0, 0, 0]);
  });

  it("sends the legacy file to the extractor", async () => {
    let received = "";
    await convertLegacyTokens("--color-ink: #000;", async (source) => {
      received = source;
      return [{ path: "color.ink", value: "#000" }];
    });
    expect(received).toBe("--color-ink: #000;");
  });

  it("rejects a __proto__ path instead of writing to every object", async () => {
    try {
      await expect(convertLegacyTokens("", returning([{ path: "__proto__.ink", value: "#000000" }]))).rejects.toThrow(
        '"__proto__.ink" uses __proto__, which cannot be a token or group name',
      );
      expect(Object.hasOwn(Object.prototype, "ink")).toBe(false);
    } finally {
      Reflect.deleteProperty(Object.prototype, "ink");
    }
  });

  it("rejects an alias that points to a color that was not returned", async () => {
    await expect(convertLegacyTokens("", returning([{ path: "color.text", value: "{color.ink}" }]))).rejects.toThrow(
      "Token not found: color.ink (via color.text)",
    );
  });

  it("rejects values that are not hex or an alias", async () => {
    await expect(convertLegacyTokens("", returning([{ path: "color.ink", value: "rgb(0, 0, 0)" }]))).rejects.toThrow(
      'color.ink: "rgb(0, 0, 0)" is not a hex color or an alias',
    );
  });

  it("names the alpha channel when a hex color has one, instead of saying it is not a hex color", async () => {
    await expect(convertLegacyTokens("", returning([
      { path: "color.overlay", value: "#00000080" },
      { path: "color.scrim", value: "#0008" },
    ]))).rejects.toThrow(
      /color\.overlay: "#00000080" has an alpha channel, which is not supported yet, so use a six-digit hex like #rrggbb\n- color\.scrim: "#0008" has an alpha channel/,
    );
  });

  it("rejects paths that are not token paths", async () => {
    await expect(convertLegacyTokens("", returning([{ path: "color ink", value: "#000" }]))).rejects.toThrow(
      '"color ink" is not a token path like color.ink',
    );
  });

  it("rejects the same path twice", async () => {
    await expect(convertLegacyTokens("", returning([
      { path: "color.ink", value: "#000" },
      { path: "color.ink", value: "#111" },
    ]))).rejects.toThrow("color.ink: the same path came back twice");
  });

  it("rejects a token that would sit inside another token", async () => {
    await expect(convertLegacyTokens("", returning([
      { path: "color.ink", value: "#000" },
      { path: "color.ink.soft", value: "#111" },
    ]))).rejects.toThrow("color.ink.soft: ink is already a token, so it cannot hold other tokens");
  });

  it("explains when a token has the same path as a group that came before it", async () => {
    await expect(convertLegacyTokens("", returning([
      { path: "color.brand.500", value: "#111" },
      { path: "color.brand", value: "#000" },
    ]))).rejects.toThrow("color.brand: this path already holds other tokens, so it cannot be a token too");
  });

  it("lists every problem at once", async () => {
    await expect(convertLegacyTokens("", returning([
      { path: "color.a", value: "red" },
      { path: "color.b", value: "{color.gone}" },
    ]))).rejects.toThrow(/color\.a: "red".*\n- Token not found: color\.gone/s);
  });

  it("fails when no colors were found", async () => {
    await expect(convertLegacyTokens("", returning([]))).rejects.toThrow("No colors were found in the legacy file");
  });
});
