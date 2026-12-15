import { describe, expect, it } from "vitest";
import { formatBody, formatInline, safeUrl } from "../src/render/inline.js";
import { renderTemplate } from "../src/render/index.js";
import { STARTERS } from "../src/starters.js";
import { THEME_IDS, type TemplateDocument } from "../src/schema.js";
import { contrastText, resolveTheme } from "../src/themes.js";

const base: TemplateDocument = {
  name: "Test",
  subject: "Hello {{first_name}}",
  preheader: "Preview text",
  themeId: "aurora",
  blocks: [
    { type: "header", brandName: "Acme" },
    { type: "hero", heading: "Big news", button: { label: "Go", url: "{{cta_url}}" } },
    { type: "footer", companyName: "Acme Inc." },
  ],
};

describe("inline formatting", () => {
  it("escapes HTML before applying markup", () => {
    expect(formatInline("<script>alert(1)</script> **bold**", { linkColor: "#000" })).toBe(
      "&lt;script&gt;alert(1)&lt;/script&gt; <strong>bold</strong>",
    );
  });

  it("only allows safe link schemes", () => {
    expect(safeUrl("javascript:alert(1)")).toBe("#");
    expect(safeUrl("https://example.com/?a=1&b=2")).toBe("https://example.com/?a=1&amp;b=2");
    expect(safeUrl("{{unsubscribe_url}}")).toBe("{{unsubscribe_url}}");
    expect(safeUrl("mailto:hi@example.com")).toBe("mailto:hi@example.com");
    expect(safeUrl("example.com/path")).toBe("https://example.com/path");
    const html = formatInline("[click](javascript:alert(1))", { linkColor: "#000" });
    expect(html).toContain('href="#"');
  });

  it("builds paragraphs and bullet lists", () => {
    const html = formatBody("One\ntwo\n\n- a\n- b", { linkColor: "#000", paragraphSpacing: 16 });
    expect(html).toContain("One<br>two");
    expect(html).toMatch(/<ul[^>]*><li[^>]*>a<\/li><li[^>]*>b<\/li><\/ul>/);
  });
});

describe("themes", () => {
  it("applies brand overrides with readable button text", () => {
    const t = resolveTheme("aurora", { primary: "#ffd400", radius: "none" });
    expect(t.colors.primary).toBe("#ffd400");
    expect(t.colors.onPrimary).toBe("#111111");
    expect(t.radius.button).toBe(0);
    expect(contrastText("#000000")).toBe("#ffffff");
  });

  it("sanitises custom font names", () => {
    const t = resolveTheme("minimal", { headingFont: "Evil'; } body{x:y" });
    expect(t.fonts.heading.family).not.toContain(";");
  });
});

describe("renderTemplate", () => {
  it("renders every starter in every theme without MJML errors", async () => {
    for (const s of STARTERS) {
      for (const themeId of THEME_IDS) {
        const r = await renderTemplate({ ...s.document, themeId });
        expect(r.warnings.filter((w) => w.startsWith("MJML")), `${s.id}/${themeId}`).toEqual([]);
        expect(r.html).toContain("<!doctype html>");
        expect(r.sizeBytes).toBeLessThan(102 * 1024);
      }
    }
  });

  it("produces subject, preheader, plain text and merge tags", async () => {
    const r = await renderTemplate(base);
    expect(r.html).toContain("<title>Hello {{first_name}}</title>");
    expect(r.html).toContain("Preview text");
    expect(r.text).toContain("Big news");
    expect(r.text).toContain("Go: {{cta_url}}");
    expect(r.mergeTags).toEqual(expect.arrayContaining(["cta_url", "first_name", "unsubscribe_url"]));
  });

  it("fills merge tags from preview data and escapes them", async () => {
    const r = await renderTemplate(base, { data: { first_name: "<Sam>" } });
    expect(r.html).toContain("Hello &lt;Sam&gt;");
    expect(r.html).toContain("{{cta_url}}");
  });

  it("warns about missing footer, preheader and alt text", async () => {
    const r = await renderTemplate({
      ...base,
      preheader: undefined,
      blocks: [{ type: "image", url: "http://example.com/a.png", alt: "" }],
    });
    expect(r.warnings.join("\n")).toMatch(/footer/);
    expect(r.warnings.join("\n")).toMatch(/preheader/);
    expect(r.warnings.join("\n")).toMatch(/alt text/);
    expect(r.warnings.join("\n")).toMatch(/https/);
  });

  it("keeps merge tag case in uppercase eyebrows", async () => {
    const r = await renderTemplate({ ...base, blocks: [{ type: "hero", eyebrow: "Issue {{issue}}", heading: "Hi" }] });
    expect(r.html).toContain("Issue {{issue}}");
  });
});
