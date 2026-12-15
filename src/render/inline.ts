/**
 * Safe conversion of the small inline text syntax used in blocks into HTML.
 * Everything is HTML-escaped first; only the constructs below produce markup.
 *
 *   **bold**   *italic*   [label](url)   {{merge_tag}}   "- " bullet lines
 */

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const MERGE_TAG = /^\{\{\s*[\w.]+\s*\}\}$/;

/** Allows http(s), mailto, tel, in-page anchors and merge tags. Anything else becomes "#". */
export function safeUrl(raw: string | undefined): string {
  const url = (raw ?? "").trim();
  if (!url) return "#";
  if (MERGE_TAG.test(url)) return url;
  if (/^(https?:|mailto:|tel:)/i.test(url) || url.startsWith("#")) return escapeHtml(url);
  if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(url)) return escapeHtml(`https://${url}`);
  return "#";
}

export interface InlineOptions {
  linkColor: string;
}

/** Formats one line of inline syntax into HTML. */
export function formatInline(text: string, opts: InlineOptions): string {
  let out = escapeHtml(text);
  // Links: [label](url). The URL was escaped along with the text, so unescape before sanitising.
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, url: string) => {
    const href = safeUrl(url.replace(/&amp;/g, "&"));
    return `<a href="${href}" style="color:${opts.linkColor};text-decoration:underline;">${label}</a>`;
  });
  out = out.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<em>$2</em>");
  return out;
}

/**
 * Formats a multi-paragraph body. Blank lines separate paragraphs, single
 * newlines become <br>, and runs of "- " lines become a bullet list.
 */
export function formatBody(body: string, opts: InlineOptions & { paragraphSpacing: number }): string {
  const paragraphs = body.replace(/\r\n/g, "\n").trim().split(/\n\s*\n/);
  return paragraphs
    .map((para, i) => {
      const lines = para.split("\n");
      const margin = i === paragraphs.length - 1 ? 0 : opts.paragraphSpacing;
      if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
        const items = lines
          .map((l) => `<li style="margin:0 0 6px 0;">${formatInline(l.replace(/^\s*[-•]\s+/, ""), opts)}</li>`)
          .join("");
        return `<ul style="margin:0 0 ${margin}px 0;padding:0 0 0 22px;">${items}</ul>`;
      }
      return `<p style="margin:0 0 ${margin}px 0;">${lines.map((l) => formatInline(l, opts)).join("<br>")}</p>`;
    })
    .join("");
}

/** Strips the inline syntax for the plain-text version. */
export function plainInline(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1 ($2)")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1$2");
}
