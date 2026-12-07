# theme-contrast

Check WCAG contrast for every theme in a [DTCG 2025.10](https://www.designtokens.org/tr/2025.10/) design-token file: brand × light/dark × high contrast.

Work in progress. Today it can read srgb colors from a token file, follow aliases, and check a text/background pair against WCAG AA and AAA.

## Roadmap

- [x] Read DTCG colors and compute WCAG contrast for one pair
- [x] Pass/fail against WCAG AA and AAA, normal and large text
- [x] Convert legacy color tokens (CSS variables, Sass, Tailwind) to DTCG 2025.10 with Claude
- [ ] Expand theme modes with the DTCG resolver
- [ ] Contrast matrix output
- [ ] CI exit code
- [ ] Pull-request comment

## Checking a pair

`checkPair(tokens, foreground, background, size?)` takes two token paths, follows any aliases, and returns the contrast ratio with the WCAG results. `size` is `"normal"` (default) or `"large"`.

```ts
checkPair(tokens, "color.text", "color.background");
// { foreground: "color.text", background: "color.background", size: "normal", ratio: 4.4775…, aa: false, aaa: false }

checkPair(tokens, "color.text", "color.background", "large");
// { ..., size: "large", ratio: 4.4775…, aa: true, aaa: false }
```

To check several pairs at once, `checkPairs(tokens, pairs)` takes a list of `{ foreground, background, size? }` and returns one result per pair, in the same order.

The ratio is not rounded before the check, so 4.4775 fails AA for normal text (4.5) even though it would show as 4.5 with one decimal. A missing or broken token throws an error that names the path.

## Converting legacy tokens

`convertLegacyTokens(source, claudeExtractor())` asks Claude to list the colors in an old token file, builds the DTCG 2025.10 tree in code, and checks every token with the same resolver the contrast check uses. If any color or alias is wrong, it throws and lists every problem instead of returning a broken file. It needs `ANTHROPIC_API_KEY`.

## Development

```sh
npm install
npm test
```

## License

MIT
