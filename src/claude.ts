import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { ExtractColors } from "./convert.js";

const LegacyColors = z.object({
  colors: z.array(z.object({ path: z.string(), value: z.string() })),
});

const INSTRUCTIONS = `You read legacy design-token files (CSS custom properties, Sass variables, Tailwind config, plain JSON) and list every color in them.

For each color, return:
- path: a dot-separated token path made from the original name, in lowercase. For example --color-ink becomes color.ink, and colors.brand.500 becomes color.brand.500.
- value: the color as #rrggbb hex. When the original points at another color variable, return an alias to that color's path in braces instead, like {color.ink}.

Convert rgb() and hsl() colors to hex. Skip anything that is not a color, and skip colors with transparency. Only list colors that are in the file.`;

export function claudeExtractor(client: Anthropic = new Anthropic()): ExtractColors {
  return async (source) => {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: INSTRUCTIONS,
      messages: [{ role: "user", content: `<legacy_tokens>\n${source}\n</legacy_tokens>` }],
      output_config: { format: betaZodOutputFormat(LegacyColors) },
    });
    if (response.stop_reason === "refusal") {
      throw new Error("Claude declined to convert this file");
    }
    if (response.stop_reason === "max_tokens") {
      throw new Error("The file is too long to convert in one request");
    }
    if (!response.parsed_output) {
      throw new Error("Claude did not return the expected list of colors");
    }
    return response.parsed_output.colors;
  };
}
