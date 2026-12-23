import { resolveColor, type TokenTree } from "./tokens.js";

export type LegacyColor = { path: string; value: string };
export type ExtractColors = (source: string) => Promise<LegacyColor[]>;

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const HEX_WITH_ALPHA = /^#([0-9a-f]{4}|[0-9a-f]{8})$/i;
const ALIAS = /^\{[^{}]+\}$/;
const PATH = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;

function hexToSrgb(hex: string) {
  const digits = hex.slice(1);
  const full = digits.length === 3 ? [...digits].map((d) => d + d).join("") : digits;
  const components = [0, 2, 4].map((i) => Math.round((parseInt(full.slice(i, i + 2), 16) / 255) * 10000) / 10000);
  return { colorSpace: "srgb", components, hex: `#${full.toLowerCase()}` };
}

function setToken(tree: TokenTree, path: string, token: TokenTree): void {
  const keys = path.split(".");
  const last = keys.pop() as string;
  let group = tree;
  for (const key of keys) {
    const next = group[key] ?? {};
    if (typeof next !== "object" || next === null || "$value" in next) {
      throw new Error(`${path}: ${key} is already a token, so it cannot hold other tokens`);
    }
    group[key] = next;
    group = next as TokenTree;
  }
  const existing = group[last];
  if (existing !== undefined) {
    const isGroup = typeof existing === "object" && existing !== null && !("$value" in existing);
    throw new Error(
      isGroup
        ? `${path}: this path already holds other tokens, so it cannot be a token too`
        : `${path}: the same path came back twice`,
    );
  }
  group[last] = token;
}

export async function convertLegacyTokens(source: string, extract: ExtractColors): Promise<TokenTree> {
  const colors = await extract(source);
  if (colors.length === 0) {
    throw new Error("No colors were found in the legacy file");
  }
  const tree: TokenTree = {};
  const added: string[] = [];
  const errors: string[] = [];
  for (const { path, value } of colors) {
    if (!PATH.test(path)) {
      errors.push(`"${path}" is not a token path like color.ink`);
      continue;
    }
    if (path.split(".").includes("__proto__")) {
      errors.push(`"${path}" uses __proto__, which cannot be a token or group name`);
      continue;
    }
    if (HEX_WITH_ALPHA.test(value)) {
      errors.push(`${path}: "${value}" has an alpha channel, which is not supported yet, so use a six-digit hex like #rrggbb`);
      continue;
    }
    if (!HEX.test(value) && !ALIAS.test(value)) {
      errors.push(`${path}: "${value}" is not a hex color or an alias`);
      continue;
    }
    try {
      setToken(tree, path, { $type: "color", $value: HEX.test(value) ? hexToSrgb(value) : value });
      added.push(path);
    } catch (error) {
      errors.push((error as Error).message);
    }
  }
  for (const path of added) {
    try {
      resolveColor(tree, path);
    } catch (error) {
      errors.push((error as Error).message);
    }
  }
  if (errors.length > 0) {
    throw new Error(`The converted tokens did not pass validation:\n- ${errors.join("\n- ")}`);
  }
  return tree;
}
