import mjml2html from "mjml";
import type { Block, TemplateDocument } from "../schema.js";
import { resolveTheme } from "../themes.js";
import { escapeHtml, plainInline } from "./inline.js";
import { toMjml } from "./mjml.js";

export interface RenderResult {
  html: string;
  text: string;
  mjml: string;
  /** Merge tags found in the template, e.g. ["first_name", "unsubscribe_url"]. */
  mergeTags: string[];
  sizeBytes: number;
  warnings: string[];
}

/** Gmail clips messages whose HTML is larger than about 102 KB. */
const GMAIL_CLIP_BYTES = 102 * 1024;

export interface RenderOptions {
  /**
   * Values for merge tags, used for previews. Tags without a value are left
   * as {{tag}} so the sending platform can fill them in later.
   */
  data?: Record<string, string>;
}

export async function renderTemplate(doc: TemplateDocument, opts: RenderOptions = {}): Promise<RenderResult> {
  const theme = resolveTheme(doc.themeId, doc.style);
  const mjml = toMjml(doc, theme);
  const result = await mjml2html(mjml, { validationLevel: "soft", keepComments: false });

  const mergeTags = [...new Set([...result.html.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]!))].sort();
  const html = opts.data ? fillMergeTags(result.html, opts.data, true) : result.html;
  const text = opts.data ? fillMergeTags(toPlainText(doc), opts.data, false) : toPlainText(doc);
  const warnings = [
    ...result.errors.map((e) => `MJML: ${e.formattedMessage ?? e.message}`),
    ...designWarnings(doc),
  ];
  const sizeBytes = Buffer.byteLength(html, "utf8");
  if (sizeBytes > GMAIL_CLIP_BYTES) {
    warnings.push(`HTML is ${Math.round(sizeBytes / 1024)} KB; Gmail clips messages over 102 KB. Remove some blocks.`);
  }
  return { html, text, mjml, mergeTags, sizeBytes, warnings };
}

/** Replaces {{tag}} with values from data; HTML output is escaped. */
export function fillMergeTags(input: string, data: Record<string, string>, html: boolean): string {
  return input.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, key: string) => {
    const v = data[key];
    if (v === undefined) return m;
    return html ? escapeHtml(v) : v;
  });
}

function designWarnings(doc: TemplateDocument): string[] {
  const w: string[] = [];
  const types = doc.blocks.map((b) => b.type);
  if (!types.includes("footer")) {
    w.push("No footer block: marketing emails should include a postal address and an unsubscribe link.");
  }
  if (!doc.preheader) w.push("No preheader: inboxes will show the first text of the email as the preview.");
  if (doc.subject.length > 70) w.push("Subject is longer than 70 characters and may be cut off on mobile.");
  const ctas = doc.blocks.filter((b) => b.type === "button" || (b.type === "hero" && b.button)).length;
  if (ctas > 3) w.push(`There are ${ctas} call-to-action buttons; 1 or 2 usually convert better.`);
  for (const [i, b] of doc.blocks.entries()) {
    const imgs = imagesOf(b);
    for (const img of imgs) {
      if (!img.alt?.trim()) w.push(`Block ${i + 1} (${b.type}): add alt text so the email reads well with images off.`);
      if (img.src.startsWith("http://")) w.push(`Block ${i + 1} (${b.type}): use https image URLs; many clients block http.`);
    }
  }
  return w;
}

function imagesOf(b: Block): { src: string; alt?: string }[] {
  switch (b.type) {
    case "image":
      return [{ src: b.url, alt: b.alt }];
    case "hero":
      return b.imageUrl ? [{ src: b.imageUrl, alt: b.imageAlt }] : [];
    case "header":
      return b.logoUrl ? [{ src: b.logoUrl, alt: b.brandName }] : [];
    default:
      return [];
  }
}

/** Builds the text/plain alternative that should accompany every HTML email. */
export function toPlainText(doc: TemplateDocument): string {
  const out: string[] = [];
  const p = (s?: string) => s && out.push(plainInline(s));
  for (const b of doc.blocks) {
    switch (b.type) {
      case "header":
        p(b.brandName.toUpperCase());
        break;
      case "hero":
        p(b.eyebrow);
        p(b.heading);
        p(b.subheading);
        if (b.button) p(`${b.button.label}: ${b.button.url}`);
        break;
      case "text":
        p(b.heading);
        p(b.body);
        break;
      case "button":
        p(`${b.label}: ${b.url}`);
        break;
      case "image":
        p(b.caption ?? (b.alt ? `[${b.alt}]` : undefined));
        break;
      case "features":
        p(b.heading);
        for (const it of b.items) p(`* ${it.title}\n  ${it.body}${it.link ? `\n  ${it.link.label}: ${it.link.url}` : ""}`);
        break;
      case "quote":
        p(`"${b.text}"${b.author ? `\n  ${[b.author, b.role].filter(Boolean).join(", ")}` : ""}`);
        break;
      case "stats":
        p(b.items.map((s) => `${s.value} ${s.label}`).join("  |  "));
        break;
      case "code":
        p([b.label, b.code, b.note].filter(Boolean).join("\n"));
        break;
      case "divider":
        out.push("----------------------------------------");
        break;
      case "spacer":
        break;
      case "footer":
        out.push("--");
        p(b.companyName);
        p(b.address);
        p(b.note);
        if (b.socials?.length) p(b.socials.map((s) => `${s.network}: ${s.url}`).join("\n"));
        p(`Unsubscribe: ${b.unsubscribeUrl ?? "{{unsubscribe_url}}"}`);
        break;
    }
  }
  return out.join("\n\n").trim() + "\n";
}
