import { contrastRatio, meetsWcag, type TextSize } from "./contrast.js";
import { resolveColor, type TokenTree } from "./tokens.js";

export type PairResult = {
  foreground: string;
  background: string;
  size: TextSize;
  ratio: number;
  aa: boolean;
  aaa: boolean;
};

export type Pair = {
  foreground: string;
  background: string;
  size?: TextSize;
};

export function checkPair(tree: TokenTree, foreground: string, background: string, size: TextSize = "normal"): PairResult {
  if (size !== "normal" && size !== "large") {
    throw new Error(`${foreground} on ${background}: size must be "normal" or "large", not "${String(size)}"`);
  }
  const ratio = contrastRatio(resolveColor(tree, foreground), resolveColor(tree, background));
  return {
    foreground,
    background,
    size,
    ratio,
    aa: meetsWcag(ratio, "AA", size),
    aaa: meetsWcag(ratio, "AAA", size),
  };
}

export function checkPairs(tree: TokenTree, pairs: readonly Pair[]): PairResult[] {
  return pairs.map(({ foreground, background, size }) => checkPair(tree, foreground, background, size));
}
