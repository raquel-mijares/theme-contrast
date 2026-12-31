import type { Rgb } from "./contrast.js";

export type TokenTree = { [key: string]: unknown };

const ALIAS = /^\{([^{}]+)\}$/;

function isRecord(value: unknown): value is TokenTree {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function findToken(tree: TokenTree, path: string, via: string[]): { token: TokenTree; type: unknown } {
  let node: unknown = tree;
  let parent: unknown;
  let type: unknown;
  let extended: { group: string; target: string } | undefined;
  const walked: string[] = [];
  for (const key of path.split(".")) {
    if (isRecord(node) && "$type" in node) {
      type = node.$type;
    }
    if (isRecord(node) && typeof node.$extends === "string") {
      extended = { group: walked.join(".") || "the root group", target: node.$extends };
    }
    walked.push(key);
    parent = node;
    node = isRecord(node) && Object.hasOwn(node, key) ? node[key] : undefined;
  }
  if (isRecord(node) && typeof node.$ref === "string") {
    throw new Error(`${path}: "$ref": "${node.$ref}" is a JSON Pointer reference, which is not supported yet, so use an alias like {color.ink}`);
  }
  if (isRecord(parent) && "$value" in parent && /\.\$?value$/.test(path)) {
    const tokenPath = path.replace(/\.\$?value$/, "");
    throw new Error(`${path}: a DTCG alias points at the token, not at its value, so use {${tokenPath}}`);
  }
  const from = via.length > 0 ? ` (via ${via.join(" -> ")})` : "";
  if (isRecord(node) && !("$value" in node) && isRecord(node.$root)) {
    throw new Error(`${path} is a group with a root token, so use {${path}.$root}${from}`);
  }
  if (isRecord(node) && !("$value" in node)) {
    throw new Error(`${path} has no $value, so it is a group, not a token${from}`);
  }
  if (!isRecord(node) && extended) {
    throw new Error(`${path}: not found in the file, but ${extended.group} extends ${extended.target}, and inherited tokens are not supported yet${from}`);
  }
  if (!isRecord(node)) {
    throw new Error(`Token not found: ${path}${from}`);
  }
  return { token: node, type: node.$type ?? type };
}

function toRgb(value: unknown, path: string): Rgb {
  if (typeof value === "string" && /[{}]/.test(value)) {
    throw new Error(`${path}: "${value}" looks like an alias, but aliases are a token path in braces, like {color.ink}`);
  }
  if (typeof value === "string") {
    throw new Error(`${path}: "${value}" is a string, but DTCG 2025.10 colors are objects with colorSpace and components`);
  }
  if (!isRecord(value) || typeof value.colorSpace !== "string") {
    throw new Error(`${path}: colors need a colorSpace and components`);
  }
  if (value.colorSpace !== "srgb") {
    throw new Error(`${path}: ${value.colorSpace} colors are not supported yet, only srgb`);
  }
  const { components, alpha = 1 } = value;
  if (Array.isArray(components) && components.includes("none")) {
    throw new Error(`${path}: a "none" component has no value to measure contrast with, so give every component a number`);
  }
  if (
    Array.isArray(components) &&
    components.length === 3 &&
    components.every((c) => typeof c === "number" && Number.isInteger(c) && c >= 0 && c <= 255) &&
    components.some((c) => c > 1)
  ) {
    throw new Error(`${path}: components look like 0-255 values, but DTCG srgb components go from 0 to 1 (divide by 255)`);
  }
  if (
    !Array.isArray(components) ||
    components.length !== 3 ||
    !components.every((c) => typeof c === "number" && c >= 0 && c <= 1)
  ) {
    throw new Error(`${path}: components must be three numbers between 0 and 1`);
  }
  if (typeof alpha !== "number" || alpha < 0 || alpha > 1) {
    throw new Error(`${path}: alpha must be a number between 0 and 1`);
  }
  if (alpha !== 1) {
    throw new Error(`${path}: translucent colors need a backdrop and are not supported yet`);
  }
  return components as unknown as Rgb;
}

export function resolveColor(tree: TokenTree, path: string, seen: string[] = []): Rgb {
  if (seen.includes(path)) {
    throw new Error(`Circular alias: ${[...seen, path].join(" -> ")}`);
  }
  const { token, type } = findToken(tree, path, seen);
  if (type !== undefined && type !== "color") {
    throw new Error(`${path} is a ${String(type)} token, not a color`);
  }
  const { $value } = token;
  const alias = typeof $value === "string" ? ALIAS.exec($value) : null;
  if (alias?.[1] && /\s/.test(alias[1])) {
    throw new Error(`${path}: "${String($value)}" has spaces inside the braces, but an alias is a token path with no spaces, like {color.ink}`);
  }
  if (alias?.[1]) {
    return resolveColor(tree, alias[1], [...seen, path]);
  }
  if (type === undefined && isRecord($value)) {
    throw new Error(`${path}: no $type on the token or its groups, so add "$type": "color"`);
  }
  return toRgb($value, path);
}
