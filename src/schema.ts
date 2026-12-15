import { z } from "zod";

/**
 * The template document: a theme plus an ordered list of content blocks.
 *
 * This schema is shared by the REST API (validation), the renderer and the
 * AI generator (structured output), so it avoids features that structured
 * outputs cannot express (recursion, `.default()`, numeric ranges).
 *
 * Text fields support a small inline syntax: **bold**, *italic*,
 * [link text](https://url), line breaks, "- " bullet lists, and merge tags
 * such as {{first_name}} which are passed through untouched.
 */

export const THEME_IDS = ["aurora", "editorial", "midnight", "sunset", "minimal", "forest"] as const;
export const ThemeId = z.enum(THEME_IDS);
export type ThemeId = z.infer<typeof ThemeId>;

const Align = z.enum(["left", "center", "right"]);
const Url = z.string().describe("An https:// URL, a mailto:/tel: link, or a merge tag such as {{cta_url}}");

const Link = z.object({ label: z.string(), url: Url });

const Button = z.object({
  label: z.string(),
  url: Url,
  variant: z.enum(["primary", "secondary", "outline"]).optional(),
});

export const HeaderBlock = z.object({
  type: z.literal("header"),
  brandName: z.string().describe("Shown as a wordmark when no logo is given, and as the logo alt text"),
  logoUrl: z.string().optional(),
  links: z.array(Link).optional().describe("Up to 3 short navigation links"),
});

export const HeroBlock = z.object({
  type: z.literal("hero"),
  eyebrow: z.string().optional().describe("Small uppercase label above the heading"),
  heading: z.string(),
  subheading: z.string().optional(),
  imageUrl: z.string().optional(),
  imageAlt: z.string().optional(),
  button: Button.optional(),
  align: Align.optional(),
  background: z.enum(["surface", "tinted", "primary"]).optional(),
});

export const TextBlock = z.object({
  type: z.literal("text"),
  heading: z.string().optional(),
  body: z.string().describe("Paragraphs separated by a blank line; supports the inline syntax"),
  align: Align.optional(),
});

export const ButtonBlock = z.object({
  type: z.literal("button"),
  label: z.string(),
  url: Url,
  variant: z.enum(["primary", "secondary", "outline"]).optional(),
  align: Align.optional(),
});

export const ImageBlock = z.object({
  type: z.literal("image"),
  url: z.string(),
  alt: z.string(),
  href: z.string().optional(),
  caption: z.string().optional(),
  fullWidth: z.boolean().optional(),
});

export const FeaturesBlock = z.object({
  type: z.literal("features"),
  heading: z.string().optional(),
  items: z
    .array(
      z.object({
        icon: z.string().optional().describe("A single emoji or a small image URL"),
        title: z.string(),
        body: z.string(),
        link: Link.optional(),
      }),
    )
    .describe("2 or 3 items render side by side; more wrap into rows"),
});

export const QuoteBlock = z.object({
  type: z.literal("quote"),
  text: z.string(),
  author: z.string().optional(),
  role: z.string().optional(),
  avatarUrl: z.string().optional(),
});

export const StatsBlock = z.object({
  type: z.literal("stats"),
  items: z.array(z.object({ value: z.string(), label: z.string() })).describe("2 to 4 key figures"),
});

export const CodeBlock = z.object({
  type: z.literal("code"),
  label: z.string().optional().describe("e.g. 'Your verification code'"),
  code: z.string().describe("A short code such as a one-time password or a coupon"),
  note: z.string().optional(),
});

export const DividerBlock = z.object({ type: z.literal("divider") });

export const SpacerBlock = z.object({
  type: z.literal("spacer"),
  size: z.enum(["sm", "md", "lg"]).optional(),
});

export const FooterBlock = z.object({
  type: z.literal("footer"),
  companyName: z.string(),
  address: z.string().optional(),
  note: z.string().optional().describe("e.g. why the reader got this email"),
  socials: z
    .array(
      z.object({
        network: z.enum(["x", "facebook", "instagram", "linkedin", "youtube", "tiktok", "github", "website"]),
        url: Url,
      }),
    )
    .optional(),
  unsubscribeUrl: z.string().optional().describe("Defaults to {{unsubscribe_url}}"),
});

export const Block = z.discriminatedUnion("type", [
  HeaderBlock,
  HeroBlock,
  TextBlock,
  ButtonBlock,
  ImageBlock,
  FeaturesBlock,
  QuoteBlock,
  StatsBlock,
  CodeBlock,
  DividerBlock,
  SpacerBlock,
  FooterBlock,
]);
export type Block = z.infer<typeof Block>;
export type BlockType = Block["type"];

const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour such as #4f46e5");

/** Per-template overrides layered on top of the chosen theme. */
export const StyleOverrides = z.object({
  primary: HexColor.optional(),
  background: HexColor.optional(),
  surface: HexColor.optional(),
  text: HexColor.optional(),
  heading: HexColor.optional(),
  headingFont: z.string().optional(),
  bodyFont: z.string().optional(),
  radius: z.enum(["none", "small", "medium", "large"]).optional(),
});
export type StyleOverrides = z.infer<typeof StyleOverrides>;

export const TemplateDocument = z.object({
  name: z.string().min(1).max(200),
  subject: z.string().max(300),
  preheader: z.string().max(300).optional().describe("Inbox preview text shown after the subject"),
  themeId: ThemeId,
  style: StyleOverrides.optional(),
  blocks: z.array(Block).min(1).max(60),
});
export type TemplateDocument = z.infer<typeof TemplateDocument>;
