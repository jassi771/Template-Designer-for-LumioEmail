import type { Block, TemplateDocument } from "../schema.js";
import { contrastText, type Theme } from "../themes.js";
import { escapeHtml, formatBody, formatInline, safeUrl } from "./inline.js";

/**
 * Turns a template document into MJML. MJML then compiles it to table-based,
 * inlined HTML that renders consistently in Gmail, Outlook and Apple Mail.
 *
 * Layout: header and footer sit on the page background; every block between
 * them is grouped into a rounded "card" on the surface colour.
 */

const PAD_X = 40;
const attr = (s: string) => escapeHtml(s);

type Ctx = { t: Theme };

function heading(level: 1 | 2 | 3, text: string, { t }: Ctx, color = t.colors.heading, align = "left"): string {
  const size = level === 1 ? t.type.h1 : level === 2 ? t.type.h2 : t.type.h3;
  const lh = level === 3 ? 1.35 : 1.2;
  const spacing = level === 3 ? "0" : t.type.letterSpacing;
  return `<h${level} style="margin:0;font-family:${attr(t.fonts.heading.family)};font-size:${size}px;line-height:${lh};font-weight:${level === 3 ? Math.max(600, t.type.headingWeight === 400 ? 400 : 700) : t.type.headingWeight};letter-spacing:${spacing};color:${color};text-align:${align};">${formatInline(text, { linkColor: color })}</h${level}>`;
}

function button(
  label: string,
  url: string,
  variant: "primary" | "secondary" | "outline" = "primary",
  { t }: Ctx,
  align = "left",
  onDark = false,
): string {
  let bg = t.colors.primary;
  let fg = t.colors.onPrimary;
  let border = "none";
  if (onDark) {
    // On a primary-coloured hero, invert so the button still stands out.
    bg = t.colors.onPrimary;
    fg = t.colors.primary;
  } else if (variant === "secondary") {
    bg = t.colors.secondary;
    fg = t.colors.onSecondary;
  } else if (variant === "outline") {
    bg = "transparent";
    fg = t.colors.primary;
    border = `2px solid ${t.colors.primary}`;
  }
  return `<mj-button href="${safeUrl(url)}" align="${align}" background-color="${bg}" color="${fg}" border="${border}"
    border-radius="${t.radius.button}px" font-family="${attr(t.fonts.body.family)}" font-size="16px" font-weight="700"
    inner-padding="15px 30px" padding="8px 0 0 0">${escapeHtml(label)}</mj-button>`;
}

function text(html: string, { t }: Ctx, opts: { align?: string; color?: string; size?: number; padding?: string } = {}) {
  return `<mj-text align="${opts.align ?? "left"}" color="${opts.color ?? t.colors.text}" font-size="${opts.size ?? t.type.body}px"
    line-height="${t.type.lineHeight}" font-family="${attr(t.fonts.body.family)}" padding="${opts.padding ?? "0"}">${html}</mj-text>`;
}

function body(s: string, ctx: Ctx, color?: string) {
  return formatBody(s, { linkColor: color ?? ctx.t.colors.primary, paragraphSpacing: Math.round(ctx.t.type.body * 1.1) });
}

function section(inner: string, opts: { bg?: string; padding?: string; cssClass?: string } = {}) {
  const bg = opts.bg ? ` background-color="${opts.bg}"` : "";
  const css = opts.cssClass ? ` css-class="${opts.cssClass}"` : "";
  return `<mj-section${bg}${css} padding="${opts.padding ?? `8px ${PAD_X}px`}">${inner}</mj-section>`;
}

function eyebrow(label: string, ctx: Ctx, color: string, align: string) {
  const { t } = ctx;
  // Uppercase with CSS, not JS, so merge tags like {{month}} keep their case.
  const transform = t.layout.uppercaseEyebrow ? "text-transform:uppercase;" : "";
  return text(`<span style="${transform}">${escapeHtml(label)}</span>`, ctx, {
    align,
    color,
    size: 12,
    padding: "0 0 14px 0",
  }).replace("<mj-text", `<mj-text font-weight="700" letter-spacing="0.14em"`);
}

const BLOCK_RENDERERS: { [K in Block["type"]]: (b: Extract<Block, { type: K }>, ctx: Ctx) => string } = {
  header: (b, ctx) => {
    const { t } = ctx;
    const align = b.links?.length ? "left" : t.layout.headerAlign;
    const brand = b.logoUrl
      ? `<mj-image src="${safeUrl(b.logoUrl)}" alt="${attr(b.brandName)}" width="140px" align="${align}" padding="0" />`
      : text(escapeHtml(b.brandName), ctx, { align, color: t.colors.heading, size: 22, padding: "0" }).replace(
          "<mj-text",
          `<mj-text font-weight="800" letter-spacing="-0.02em" font-family="${attr(t.fonts.heading.family)}"`,
        );
    if (!b.links?.length) {
      return section(`<mj-column>${brand}</mj-column>`, { padding: "32px 8px 24px" });
    }
    const links = b.links
      .slice(0, 3)
      .map(
        (l) =>
          `<a href="${safeUrl(l.url)}" style="color:${t.colors.muted};text-decoration:none;font-weight:600;margin-left:18px;">${escapeHtml(l.label)}</a>`,
      )
      .join("");
    return section(
      `<mj-column width="45%" vertical-align="middle">${brand}</mj-column>
       <mj-column width="55%" vertical-align="middle">${text(links, ctx, { align: "right", size: 14, padding: "0" })}</mj-column>`,
      { padding: "32px 8px 24px", cssClass: "lumio-header" },
    );
  },

  hero: (b, ctx) => {
    const { t } = ctx;
    const align = b.align ?? "left";
    const tone = b.background ?? "surface";
    const onPrimary = tone === "primary";
    const bg = tone === "primary" ? t.colors.primary : tone === "tinted" ? t.colors.tinted : undefined;
    const headColor = onPrimary ? t.colors.onPrimary : t.colors.heading;
    const subColor = onPrimary ? t.colors.onPrimary : t.colors.muted;
    const parts: string[] = [];
    if (b.imageUrl) {
      parts.push(
        `<mj-image src="${safeUrl(b.imageUrl)}" alt="${attr(b.imageAlt ?? "")}" border-radius="${t.radius.image}px" padding="0 0 32px 0" />`,
      );
    }
    if (b.eyebrow) parts.push(eyebrow(b.eyebrow, ctx, onPrimary ? t.colors.onPrimary : t.colors.primary, align));
    parts.push(text(heading(1, b.heading, ctx, headColor, align), ctx, { align }));
    if (b.subheading) {
      parts.push(text(body(b.subheading, ctx, headColor), ctx, { align, color: subColor, size: t.type.body + 2, padding: "16px 0 0 0" }));
    }
    if (b.button) parts.push(button(b.button.label, b.button.url, b.button.variant, ctx, align, onPrimary).replace('padding="8px 0 0 0"', 'padding="28px 0 0 0"'));
    return section(`<mj-column>${parts.join("\n")}</mj-column>`, { bg, padding: `48px ${PAD_X}px 40px` });
  },

  text: (b, ctx) => {
    const align = b.align ?? "left";
    const head = b.heading ? `${heading(2, b.heading, ctx, undefined, align)}<div style="height:14px;line-height:14px;">&#8202;</div>` : "";
    return section(`<mj-column>${text(head + body(b.body, ctx), ctx, { align })}</mj-column>`, { padding: `16px ${PAD_X}px` });
  },

  button: (b, ctx) =>
    section(`<mj-column>${button(b.label, b.url, b.variant, ctx, b.align ?? "left")}</mj-column>`, { padding: `8px ${PAD_X}px 16px` }),

  image: (b, ctx) => {
    const { t } = ctx;
    const href = b.href ? ` href="${safeUrl(b.href)}"` : "";
    const radius = b.fullWidth ? 0 : t.radius.image;
    const caption = b.caption
      ? text(formatInline(b.caption, { linkColor: t.colors.muted }), ctx, {
          align: "center",
          color: t.colors.muted,
          size: 13,
          padding: `12px ${b.fullWidth ? PAD_X : 0}px 0`,
        })
      : "";
    return section(
      `<mj-column><mj-image src="${safeUrl(b.url)}" alt="${attr(b.alt)}"${href} border-radius="${radius}px" padding="0" />${caption}</mj-column>`,
      { padding: b.fullWidth ? "16px 0" : `16px ${PAD_X}px` },
    );
  },

  features: (b, ctx) => {
    const { t } = ctx;
    const out: string[] = [];
    if (b.heading) {
      out.push(section(`<mj-column>${text(heading(2, b.heading, ctx, undefined, "center"), ctx, { align: "center" })}</mj-column>`, { padding: `24px ${PAD_X}px 8px` }));
    }
    const perRow = b.items.length === 4 ? 2 : Math.min(3, b.items.length);
    for (let i = 0; i < b.items.length; i += perRow) {
      const row = b.items.slice(i, i + perRow);
      const cols = row
        .map((item) => {
          const isImg = item.icon && /^(https?:)?\/\//.test(item.icon);
          const icon = item.icon
            ? isImg
              ? `<mj-image src="${safeUrl(item.icon)}" alt="" width="44px" align="left" padding="0 0 14px 0" />`
              : text(`<span style="display:inline-block;width:48px;height:48px;line-height:48px;text-align:center;font-size:24px;border-radius:${Math.min(t.radius.card, 14)}px;background:${t.colors.tinted};">${escapeHtml(item.icon)}</span>`, ctx, { padding: "0 0 14px 0" })
            : "";
          const link = item.link
            ? `<div style="height:10px;line-height:10px;">&#8202;</div><a href="${safeUrl(item.link.url)}" style="color:${t.colors.primary};font-weight:700;text-decoration:none;">${escapeHtml(item.link.label)} &rarr;</a>`
            : "";
          return `<mj-column padding="0 10px 20px">${icon}${text(heading(3, item.title, ctx) + `<div style="height:8px;line-height:8px;">&#8202;</div>` + `<div style="color:${t.colors.muted};font-size:${t.type.body - 1}px;">${body(item.body, ctx)}</div>` + link, ctx)}</mj-column>`;
        })
        .join("");
      out.push(section(cols, { padding: `16px ${PAD_X - 10}px 0` }));
    }
    return out.join("\n");
  },

  quote: (b, ctx) => {
    const { t } = ctx;
    const avatar = b.avatarUrl
      ? `<mj-image src="${safeUrl(b.avatarUrl)}" alt="${attr(b.author ?? "")}" width="56px" height="56px" border-radius="28px" align="center" padding="20px 0 0 0" />`
      : "";
    const who = [b.author && `<strong style="color:${t.colors.heading};">${escapeHtml(b.author)}</strong>`, b.role && escapeHtml(b.role)]
      .filter(Boolean)
      .join(`<span style="color:${t.colors.muted};"> &middot; </span>`);
    return section(
      `<mj-column background-color="${t.colors.tinted}" border-radius="${Math.max(t.radius.card - 4, 0)}px" padding="32px 28px">
        ${text(`<span style="font-family:${attr(t.fonts.heading.family)};font-size:56px;line-height:40px;color:${t.colors.primary};">&ldquo;</span>`, ctx, { align: "center", padding: "0" })}
        ${text(`<span style="font-family:${attr(t.fonts.heading.family)};font-size:20px;line-height:1.5;color:${t.colors.heading};">${formatInline(b.text, { linkColor: t.colors.primary })}</span>`, ctx, { align: "center", padding: "8px 0 0 0" })}
        ${avatar}
        ${who ? text(who, ctx, { align: "center", size: 14, color: t.colors.muted, padding: "16px 0 0 0" }) : ""}
      </mj-column>`,
      { padding: `24px ${PAD_X}px` },
    );
  },

  stats: (b, ctx) => {
    const { t } = ctx;
    const cols = b.items
      .slice(0, 4)
      .map(
        (s) =>
          `<mj-column padding="0 6px 16px">${text(
            `<div style="font-family:${attr(t.fonts.heading.family)};font-size:${t.type.h1}px;line-height:1.1;font-weight:${t.type.headingWeight};color:${t.colors.primary};letter-spacing:${t.type.letterSpacing};">${escapeHtml(s.value)}</div><div style="height:6px;line-height:6px;">&#8202;</div><div style="font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:${t.colors.muted};font-weight:700;">${escapeHtml(s.label)}</div>`,
            ctx,
            { align: "center" },
          )}</mj-column>`,
      )
      .join("");
    return section(cols, { padding: `24px ${PAD_X - 6}px 8px` });
  },

  code: (b, ctx) => {
    const { t } = ctx;
    const label = b.label ? text(escapeHtml(b.label), ctx, { align: "center", size: 13, color: t.colors.muted, padding: "0 0 10px 0" }) : "";
    const note = b.note ? text(formatInline(b.note, { linkColor: t.colors.primary }), ctx, { align: "center", size: 13, color: t.colors.muted, padding: "12px 0 0 0" }) : "";
    return section(
      `<mj-column background-color="${t.colors.tinted}" border-radius="${Math.max(t.radius.card - 4, 0)}px" padding="28px 20px">
        ${label}
        ${text(`<span style="font-family:'SFMono-Regular',Menlo,Consolas,'Courier New',monospace;font-size:32px;font-weight:700;letter-spacing:0.3em;color:${t.colors.heading};">${escapeHtml(b.code)}</span>`, ctx, { align: "center" })}
        ${note}
      </mj-column>`,
      { padding: `16px ${PAD_X}px` },
    );
  },

  divider: (_b, { t }) =>
    section(`<mj-column><mj-divider border-color="${t.colors.border}" border-width="1px" padding="0" /></mj-column>`, { padding: `20px ${PAD_X}px` }),

  spacer: (b) => {
    const h = { sm: 12, md: 28, lg: 52 }[b.size ?? "md"];
    return section(`<mj-column><mj-spacer height="${h}px" /></mj-column>`, { padding: "0" });
  },

  footer: (b, ctx) => {
    const { t } = ctx;
    const link = (href: string, label: string) =>
      `<a href="${safeUrl(href)}" style="color:${t.colors.footerText};text-decoration:underline;">${escapeHtml(label)}</a>`;
    const socialLabel: Record<string, string> = {
      x: "X",
      facebook: "Facebook",
      instagram: "Instagram",
      linkedin: "LinkedIn",
      youtube: "YouTube",
      tiktok: "TikTok",
      github: "GitHub",
      website: "Website",
    };
    const socials = b.socials?.length
      ? `<p style="margin:0 0 18px 0;font-weight:700;">${b.socials
          .map((s) => `<a href="${safeUrl(s.url)}" style="color:${t.colors.muted};text-decoration:none;">${socialLabel[s.network]}</a>`)
          .join(`<span style="color:${t.colors.border};">&nbsp;&nbsp;&bull;&nbsp;&nbsp;</span>`)}</p>`
      : "";
    const lines = [
      `<p style="margin:0 0 6px 0;font-weight:700;color:${t.colors.muted};">${escapeHtml(b.companyName)}</p>`,
      b.address ? `<p style="margin:0 0 12px 0;">${escapeHtml(b.address)}</p>` : "",
      b.note ? `<p style="margin:0 0 12px 0;">${formatInline(b.note, { linkColor: t.colors.footerText })}</p>` : "",
      `<p style="margin:0;">${link(b.unsubscribeUrl ?? "{{unsubscribe_url}}", "Unsubscribe")}&nbsp;&nbsp;&middot;&nbsp;&nbsp;${link("{{preferences_url}}", "Email preferences")}</p>`,
    ].join("");
    return section(`<mj-column>${text(socials + lines, ctx, { align: "center", size: 13, color: t.colors.footerText })}</mj-column>`, {
      padding: "32px 24px 40px",
    });
  },
};

export function renderBlock(block: Block, t: Theme): string {
  const fn = BLOCK_RENDERERS[block.type] as (b: Block, ctx: Ctx) => string;
  return fn(block, { t });
}

const OUTSIDE_CARD = new Set<Block["type"]>(["header", "footer"]);

export function toMjml(doc: TemplateDocument, t: Theme): string {
  // Group consecutive in-card blocks so each run becomes one rounded card.
  const chunks: string[] = [];
  let card: string[] = [];
  const flushCard = () => {
    if (!card.length) return;
    const classes = t.layout.cardShadow ? "lumio-card lumio-card-clip" : "lumio-card-clip";
    const border = t.layout.cardShadow || t.colors.surface !== t.colors.background ? "" : ` border="1px solid ${t.colors.border}"`;
    chunks.push(
      `<mj-wrapper background-color="${t.colors.surface}" border-radius="${t.radius.card}px"${border} padding="0" css-class="${classes}">${card.join("\n")}</mj-wrapper>`,
    );
    card = [];
  };
  // Blocks that paint their own background sit flush with the card edge;
  // everything else gets breathing room at the top and bottom of the card.
  const flush = (b: Block) => b.type === "hero" && (b.background === "primary" || b.background === "tinted");
  const edge = `<mj-section padding="0"><mj-column><mj-spacer height="16px" /></mj-column></mj-section>`;
  let cardBlocks: Block[] = [];
  const flushRun = () => {
    if (!cardBlocks.length) return;
    if (!flush(cardBlocks[0]!)) card.push(edge);
    for (const b of cardBlocks) card.push(renderBlock(b, t));
    if (!flush(cardBlocks[cardBlocks.length - 1]!)) card.push(edge);
    cardBlocks = [];
    flushCard();
  };
  for (const block of doc.blocks) {
    if (OUTSIDE_CARD.has(block.type)) {
      flushRun();
      chunks.push(renderBlock(block, t));
    } else {
      cardBlocks.push(block);
    }
  }
  flushRun();

  const fonts = new Map<string, string>();
  for (const f of [t.fonts.heading, t.fonts.body]) {
    if (f.href) fonts.set(f.family.split(",")[0]!.replace(/'/g, "").trim(), f.href);
  }

  return `<mjml lang="en">
  <mj-head>
    <mj-title>${escapeHtml(doc.subject)}</mj-title>
    ${doc.preheader ? `<mj-preview>${escapeHtml(doc.preheader)}</mj-preview>` : ""}
    ${[...fonts].map(([name, href]) => `<mj-font name="${attr(name)}" href="${attr(href)}" />`).join("\n    ")}
    <mj-attributes>
      <mj-all font-family="${attr(t.fonts.body.family)}" />
      <mj-section padding="0" />
      <mj-column padding="0" />
    </mj-attributes>
    <mj-style>
      .lumio-card-clip { overflow: hidden; }
      .lumio-card { box-shadow: 0 1px 2px rgba(16,16,40,0.04), 0 12px 32px rgba(16,16,40,0.06); }
      @media only screen and (max-width: 480px) {
        h1 { font-size: ${Math.round(t.type.h1 * 0.8)}px !important; }
        h2 { font-size: ${Math.round(t.type.h2 * 0.88)}px !important; }
        .lumio-header td { text-align: center !important; }
      }
    </mj-style>
    <mj-raw><meta name="color-scheme" content="${contrastText(t.colors.surface) === "#ffffff" ? "dark" : "light"}" /></mj-raw>
  </mj-head>
  <mj-body background-color="${t.colors.background}" width="640px">
    ${chunks.join("\n")}
  </mj-body>
</mjml>`;
}
