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

## Converting legacy tokens

`convertLegacyTokens(source, claudeExtractor())` asks Claude to list the colors in an old token file, builds the DTCG 2025.10 tree in code, and checks every token with the same resolver the contrast check uses. If any color or alias is wrong, it throws and lists every problem instead of returning a broken file. It needs `ANTHROPIC_API_KEY`.

## Development

```sh
npm install
npm test
```

## License

MIT
