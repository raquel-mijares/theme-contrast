import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/contrast.js";
import { resolveColor } from "../src/tokens.js";

const tokens = JSON.parse(readFileSync(new URL("./fixtures/basic.tokens.json", import.meta.url), "utf8"));

describe("resolveColor", () => {
  it("reads a DTCG 2025.10 srgb color", () => {
    expect(resolveColor(tokens, "color.white")).toEqual([1, 1, 1]);
  });

  it("follows aliases to the final color", () => {
    expect(resolveColor(tokens, "color.text")).toEqual([0.4667, 0.4667, 0.4667]);
  });

  it("checks one text/background pair from the file", () => {
    const ratio = contrastRatio(resolveColor(tokens, "color.text"), resolveColor(tokens, "color.background"));
    expect(ratio).toBeLessThan(4.5);
  });

  it("fails on a missing token", () => {
    expect(() => resolveColor(tokens, "color.nope")).toThrow("Token not found: color.nope");
  });

  it("names the alias chain when an alias points to a missing token", () => {
    expect(() => resolveColor(tokens, "color.muted")).toThrow(
      "Token not found: color.gone (via color.muted -> color.subtle)",
    );
  });

  it("says when a path points at a group instead of saying the token was not found", () => {
    const tree = {
      color: { ink: { $type: "color", $value: { colorSpace: "srgb", components: [0, 0, 0] } } },
      text: { $type: "color", $value: "{color}" },
    };
    expect(() => resolveColor(tree, "color")).toThrow("color has no $value, so it is a group, not a token");
    expect(() => resolveColor(tree, "text")).toThrow("color has no $value, so it is a group, not a token (via text)");
  });

  it("points at $root when a group has a root token", () => {
    const tree = {
      color: {
        $type: "color",
        brand: { $root: { $value: { colorSpace: "srgb", components: [0, 0, 0] } } },
        text: { $value: "{color.brand}" },
      },
    };
    expect(() => resolveColor(tree, "color.brand")).toThrow("color.brand is a group with a root token, so use {color.brand.$root}");
    expect(() => resolveColor(tree, "color.text")).toThrow("use {color.brand.$root} (via color.text)");
    expect(resolveColor(tree, "color.brand.$root")).toEqual([0, 0, 0]);
  });

  it("does not read names every object inherits as groups", () => {
    expect(() => resolveColor({}, "__proto__")).toThrow("Token not found: __proto__");
  });

  it("names spaces inside an alias instead of saying the token was not found", () => {
    const tree = {
      ink: { $type: "color", $value: { colorSpace: "srgb", components: [0, 0, 0] } },
      text: { $type: "color", $value: "{ ink }" },
    };
    expect(() => resolveColor(tree, "text")).toThrow(
      'text: "{ ink }" has spaces inside the braces, but an alias is a token path with no spaces, like {color.ink}',
    );
  });

  it.each(["value", "$value"])("explains that an alias ending in .%s points at the value, not the token", (ending) => {
    const tree = {
      ink: { $type: "color", $value: { colorSpace: "srgb", components: [0, 0, 0] } },
      text: { $type: "color", $value: `{ink.${ending}}` },
    };
    expect(() => resolveColor(tree, "text")).toThrow(
      `ink.${ending}: a DTCG alias points at the token, not at its value, so use {ink}`,
    );
  });

  it("still reads a token that is really named value", () => {
    const tree = {
      ink: { value: { $type: "color", $value: { colorSpace: "srgb", components: [0, 0, 0] } } },
      text: { $type: "color", $value: "{ink.value}" },
    };
    expect(resolveColor(tree, "text")).toEqual([0, 0, 0]);
  });

  it("names a JSON Pointer reference instead of saying the token was not found", () => {
    const tree = {
      ink: { $type: "color", $value: { colorSpace: "srgb", components: [0, 0, 0] } },
      text: { $type: "color", $ref: "#/ink" },
      link: { $type: "color", $value: "{text}" },
    };
    const message = 'text: "$ref": "#/ink" is a JSON Pointer reference, which is not supported yet, so use an alias like {color.ink}';
    expect(() => resolveColor(tree, "text")).toThrow(message);
    expect(() => resolveColor(tree, "link")).toThrow(message);
  });

  it("names $extends when a token could come from another group", () => {
    const tree = {
      button: { text: { $type: "color", $value: { colorSpace: "srgb", components: [0, 0, 0] } } },
      primary: {
        $extends: "{button}",
        background: { $type: "color", $value: { colorSpace: "srgb", components: [1, 1, 1] } },
      },
      label: { $type: "color", $value: "{primary.text}" },
    };
    const message = "primary.text: not found in the file, but primary extends {button}, and inherited tokens are not supported yet";
    expect(() => resolveColor(tree, "primary.text")).toThrow(message);
    expect(() => resolveColor(tree, "label")).toThrow(`${message} (via label)`);
    expect(resolveColor(tree, "primary.background")).toEqual([1, 1, 1]);
  });

  it("fails on a circular alias instead of looping forever", () => {
    expect(() => resolveColor(tokens, "color.loop-a")).toThrow("Circular alias");
  });

  it("explains that a hex string is not a DTCG 2025.10 color", () => {
    expect(() => resolveColor(tokens, "color.legacy")).toThrow(
      'color.legacy: "#777777" is a string, but DTCG 2025.10 colors are objects with colorSpace and components',
    );
  });

  it("explains when an alias is missing a brace", () => {
    expect(() => resolveColor(tokens, "color.typo")).toThrow(
      'color.typo: "{color.ink" looks like an alias, but aliases are a token path in braces, like {color.ink}',
    );
  });

  it("names the type when the token is not a color", () => {
    expect(() => resolveColor(tokens, "spacing.small")).toThrow("spacing.small is a dimension token, not a color");
  });

  it("uses the token's own $type over the one from its group", () => {
    expect(() => resolveColor(tokens, "color.focus-width")).toThrow("color.focus-width is a dimension token, not a color");
  });

  it("asks for a $type when neither the token nor its groups have one", () => {
    const black = { colorSpace: "srgb", components: [0, 0, 0] };
    const tree = {
      ink: { $value: black },
      text: { $type: "color", $value: "{ink}" },
      typed: { $type: "color", ink: { $value: black } },
      link: { $value: "{typed.ink}" },
    };
    const message = 'ink: no $type on the token or its groups, so add "$type": "color"';
    expect(() => resolveColor(tree, "ink")).toThrow(message);
    expect(() => resolveColor(tree, "text")).toThrow(message);
    expect(resolveColor(tree, "typed.ink")).toEqual([0, 0, 0]);
    expect(resolveColor(tree, "link")).toEqual([0, 0, 0]);
  });

  it("names the type when an alias points to a token that is not a color", () => {
    expect(() => resolveColor(tokens, "color.gap")).toThrow("spacing.small is a dimension token, not a color");
  });

  it("names the color space when it is not srgb", () => {
    expect(() => resolveColor(tokens, "color.wide")).toThrow(
      "color.wide: display-p3 colors are not supported yet, only srgb",
    );
  });

  it("asks for a colorSpace when the color has none", () => {
    expect(() => resolveColor(tokens, "color.bare")).toThrow("color.bare: colors need a colorSpace and components");
  });

  it("explains when components use 0-255 instead of 0-1", () => {
    expect(() => resolveColor(tokens, "color.bytes")).toThrow(
      "color.bytes: components look like 0-255 values, but DTCG srgb components go from 0 to 1 (divide by 255)",
    );
  });

  it("keeps the range error for components that are not 0-255 values", () => {
    expect(() => resolveColor(tokens, "color.negative")).toThrow(
      "color.negative: components must be three numbers between 0 and 1",
    );
  });

  it("explains that a none component cannot be measured", () => {
    expect(() => resolveColor(tokens, "color.unset-red")).toThrow(
      'color.unset-red: a "none" component has no value to measure contrast with, so give every component a number',
    );
  });

  it("refuses translucent colors instead of guessing the backdrop", () => {
    expect(() => resolveColor(tokens, "color.overlay")).toThrow("not supported yet");
  });

  it("explains when alpha is outside 0 to 1", () => {
    expect(() => resolveColor(tokens, "color.percent-alpha")).toThrow(
      "color.percent-alpha: alpha must be a number between 0 and 1",
    );
  });
});
