import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { TemplateDocument, type ThemeId } from "./schema.js";
import { listThemes } from "./themes.js";

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export class AiError extends Error {
  constructor(
    message: string,
    readonly code: "refused" | "incomplete" | "invalid_output" | "upstream",
    readonly status = 502,
  ) {
    super(message);
  }
}

export interface Designer {
  generate(input: { prompt: string; themeId?: ThemeId; brandName?: string }): Promise<TemplateDocument>;
  refine(input: { document: TemplateDocument; instruction: string }): Promise<TemplateDocument>;
}

const themeGuide = listThemes()
  .map((t) => `- ${t.id}: ${t.description} (moods: ${t.mood.join(", ")})`)
  .join("\n");

const SYSTEM_PROMPT = `You are the senior email designer behind lumioemail.com. You turn a brief into a polished HTML email template, expressed as a JSON document of content blocks. A renderer turns your JSON into responsive, email-client-safe HTML, so you decide structure, copy and theme, never raw HTML or CSS.

Themes:
${themeGuide}

Blocks, in the order a reader meets them:
- header: brand wordmark or logo, plus up to 3 short nav links.
- hero: the main message. Optional eyebrow, a heading of at most about 8 words, a one or two sentence subheading, an optional button. background "primary" makes a bold coloured panel, "tinted" a soft one.
- text: optional heading plus body. Body supports **bold**, *italic*, [link](url), blank lines between paragraphs, and "- " bullet lines.
- features: 2 to 4 items, each an emoji icon, a short title and one sentence.
- stats: 2 to 4 key figures such as "3×" or "40%".
- quote: a testimonial or pull quote.
- code: a one-time code or coupon shown large.
- button, image, divider, spacer.
- footer: always last. Company name, address, optional socials and a note on why the reader gets this email.

Design rules:
- Pick the theme whose mood fits the brief unless one is requested.
- Lead with one clear idea. Use one primary call to action, two at most.
- Keep 4 to 8 blocks. Short sentences, scannable copy, no filler.
- The subject is under 60 characters; the preheader adds new information rather than repeating the subject.
- Write merge tags for anything you don't know: {{first_name}}, {{company_name}}, {{company_address}}, and URLs such as {{cta_url}} or {{shop_url}}. Never invent real-looking URLs, prices, people or statistics that the brief did not give you; use a merge tag or neutral wording instead.
- Leave out imageUrl, logoUrl and image blocks unless the brief provides image URLs.
- Write in the language of the brief.`;

export interface ClaudeDesignerOptions {
  client?: Anthropic;
  model?: string;
  effort?: Effort;
}

/** Generates and edits templates with Claude, using structured outputs for a valid document. */
export class ClaudeDesigner implements Designer {
  private client: Anthropic;
  private model: string;
  private effort: Effort;

  constructor(opts: ClaudeDesignerOptions = {}) {
    this.client = opts.client ?? new Anthropic();
    this.model = opts.model ?? "claude-opus-5-5";
    this.effort = opts.effort ?? "medium";
  }

  async generate({ prompt, themeId, brandName }: { prompt: string; themeId?: ThemeId; brandName?: string }) {
    const extras = [
      themeId && `Use the "${themeId}" theme.`,
      brandName && `The brand is called "${brandName}"; use it instead of {{company_name}} in the header and footer.`,
    ]
      .filter(Boolean)
      .join("\n");
    return this.call(`Design an email template for this brief:\n\n<brief>\n${prompt}\n</brief>${extras ? `\n\n${extras}` : ""}`);
  }

  async refine({ document, instruction }: { document: TemplateDocument; instruction: string }) {
    return this.call(
      `Here is an existing template:\n\n<template>\n${JSON.stringify(document, null, 2)}\n</template>\n\nApply this change and return the complete updated template. Keep everything the change does not touch exactly as it is.\n\n<change>\n${instruction}\n</change>`,
    );
  }

  private async call(userContent: string): Promise<TemplateDocument> {
    let response;
    try {
      response = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: 16000,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userContent }],
        output_config: { effort: this.effort, format: betaZodOutputFormat(TemplateDocument) },
        // If a safety classifier declines, retry server-side on Anthropic's recommended fallback model.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) throw new AiError("AI is not configured: invalid Anthropic credentials.", "upstream", 503);
      if (err instanceof Anthropic.RateLimitError) throw new AiError("AI is busy; retry shortly.", "upstream", 429);
      if (err instanceof Anthropic.APIError) throw new AiError(`AI request failed (${err.status ?? "network"}).`, "upstream", 502);
      // The SDK throws when the output does not match the schema (e.g. a field over its max length).
      throw new AiError(`AI returned an invalid template: ${(err as Error).message}`, "invalid_output", 502);
    }

    if (response.stop_reason === "refusal") throw new AiError("The AI declined this request. Try rephrasing the brief.", "refused", 422);
    if (response.stop_reason === "max_tokens") throw new AiError("The AI response was cut off. Try a shorter brief.", "incomplete", 502);
    if (!response.parsed_output) throw new AiError("The AI did not return a template.", "invalid_output", 502);
    // Re-validate with the full schema (string lengths etc. are enforced client-side).
    const checked = TemplateDocument.safeParse(response.parsed_output);
    if (!checked.success) throw new AiError(`AI returned an invalid template: ${checked.error.message}`, "invalid_output", 502);
    return checked.data;
  }
}

/** True when the Anthropic SDK can find credentials in the environment. */
export function hasAnthropicCredentials(env = process.env): boolean {
  return Boolean(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN || env.ANTHROPIC_PROFILE);
}
