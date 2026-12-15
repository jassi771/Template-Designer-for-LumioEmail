# Lumio Template Designer

Backend API for creating beautifully designed, email-client-safe HTML templates for [lumioemail.com](https://lumioemail.com).

Templates are stored as a small JSON document (a theme plus an ordered list of content blocks). The API renders that document through [MJML](https://mjml.io) into responsive, table-based HTML with inlined styles that holds up in Gmail, Outlook and Apple Mail, plus a matching plain-text version.

![The six starter templates](docs/starter-gallery.png)

- **6 curated themes**: Aurora, Editorial, Midnight, Sunset, Minimal, Forest. Each has its own palette, font pairing, radius and type scale, and can be overridden per template (brand colour, fonts, corners).
- **12 content blocks**: header, hero, text, button, image, features, stats, quote, code, divider, spacer, footer.
- **6 starter templates**: welcome, newsletter, product launch, flash sale, verification code, event invite.
- **SQLite storage** with full version history, restore and optimistic locking.
- **Optional AI designer** (Claude): turn a written brief into a template, or edit one with an instruction like "make it warmer and add a testimonial".
- **Design checks** on every render: missing footer or preheader, missing alt text, http images, too many CTAs, Gmail's 102 KB clipping limit.

## Quick start

```bash
npm install
```

```bash
npm run dev
```

The API listens on `http://localhost:3000`. Open `http://localhost:3000/starters/welcome/preview` to see a rendered template, or `http://localhost:3000/themes/midnight/preview` to see a theme.

To browse every starter as static files without the server:

```bash
npm run preview:gallery
```

This writes `gallery/*.html`.

### Configuration

Copy `.env.example` to `.env` (or set the variables in your host):

| Variable | Default | Purpose |
|---|---|---|
| `PORT` / `HOST` | `3000` / `0.0.0.0` | Where the API listens |
| `DATABASE_PATH` | `./data/templates.db` | SQLite file |
| `API_KEY` | unset | When set, every route except `/health` needs `Authorization: Bearer <key>` or `x-api-key: <key>` |
| `CORS_ORIGINS` | allow all | Comma-separated list of allowed origins |
| `ANTHROPIC_API_KEY` | unset | Enables the `/ai` routes. Without it they return `503` |
| `CLAUDE_MODEL` | `claude-opus-5-5` | Model for the AI designer |
| `AI_EFFORT` | `medium` | `low`, `medium`, `high`, `xhigh` or `max` |

### Scripts

`npm run dev` (watch mode), `npm run build`, `npm start`, `npm test`, `npm run typecheck`, `npm run preview:gallery`.

## The template document

```json
{
  "name": "Spring launch",
  "subject": "Meet Lumio 2.0",
  "preheader": "Faster, calmer, and free for every plan.",
  "themeId": "aurora",
  "style": { "primary": "#e11d48", "radius": "large" },
  "blocks": [
    { "type": "header", "brandName": "Lumio", "links": [{ "label": "Docs", "url": "{{docs_url}}" }] },
    { "type": "hero", "eyebrow": "New", "heading": "Meet Lumio 2.0", "subheading": "Rebuilt for speed.",
      "button": { "label": "Try it", "url": "{{cta_url}}" } },
    { "type": "features", "items": [
      { "icon": "⚡", "title": "Fast", "body": "Twice as quick." },
      { "icon": "🛡️", "title": "Safe", "body": "Secure by default." }
    ] },
    { "type": "footer", "companyName": "Lumio", "address": "{{company_address}}" }
  ]
}
```

Text fields support a small inline syntax: `**bold**`, `*italic*`, `[label](url)`, a blank line for a new paragraph, and `- ` lines for bullets. Everything else is HTML-escaped. Merge tags like `{{first_name}}` pass through untouched so your sending platform can fill them in, and every render lists the tags it found. Links only allow `https`, `http`, `mailto`, `tel`, `#anchors` and merge tags.

`GET /schema` returns the full JSON Schema, and `GET /blocks` returns the schema of each block.

## API

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness, and whether AI is enabled |
| GET | `/schema`, `/blocks` | JSON Schemas for the document and each block |
| GET | `/themes`, `/themes/:id` | Theme catalogue |
| GET | `/themes/:id/preview` | HTML preview of a theme |
| GET | `/starters`, `/starters/:id` | Starter templates |
| GET | `/starters/:id/preview?theme=&sample=` | HTML preview of a starter, optionally in another theme |
| POST | `/render?format=json\|html\|text\|mjml` | Stateless render of `{ document, data? }` |
| GET | `/templates?search=&themeId=&limit=&offset=` | List saved templates |
| POST | `/templates` | Create from `{ document }` or `{ starterId, name?, themeId? }` |
| GET | `/templates/:id` | Get a template |
| PUT | `/templates/:id` | Replace `{ document, version? }` |
| PATCH | `/templates/:id` | Change top-level fields (`name`, `subject`, `preheader`, `themeId`, `style`, `blocks`, `version?`) |
| DELETE | `/templates/:id` | Delete |
| POST | `/templates/:id/duplicate` | Copy, with optional `{ name }` |
| GET | `/templates/:id/render?sample=` | Rendered HTML, text, merge tags and warnings as JSON |
| GET | `/templates/:id/preview?theme=&sample=` | Rendered HTML |
| GET | `/templates/:id/versions` | Version history |
| POST | `/templates/:id/versions/:version/restore` | Restore an earlier version as a new version |
| POST | `/ai/generate` | `{ prompt, themeId?, brandName?, save? }` → a new template |
| POST | `/ai/refine` | `{ document, instruction }` → the edited document |
| POST | `/templates/:id/ai/refine` | `{ instruction, version? }` → edits and saves a stored template |

Passing `version` on writes turns on optimistic locking: if someone else saved first you get `409` instead of overwriting their work. `sample=true` fills merge tags with friendly sample values for previews.

Errors are JSON: `{ "error": "...", "details": [{ "path": "blocks.2.url", "message": "..." }] }`.

### Example

```bash
curl -X POST localhost:3000/templates -H 'content-type: application/json' -d '{"starterId":"flash-sale","themeId":"forest"}'
```

```bash
curl -X POST localhost:3000/ai/generate -H 'content-type: application/json' -d '{"prompt":"Welcome email for a neighbourhood bakery, warm and friendly, with a 10% first-order coupon","save":true}'
```

## How the AI designer works

`src/ai.ts` sends the brief to Claude with a system prompt that describes the themes, blocks and design rules, and asks for output matching the template schema (structured outputs). The response is validated again before it is saved, so the API never stores an invalid document. Claude is told to use merge tags instead of inventing URLs, prices or people. If a request is declined by a safety classifier, it is retried server-side on Anthropic's recommended fallback model; a final refusal returns `422`.

## Project layout

```
src/
  schema.ts        Zod schema for documents and blocks (shared by API, renderer and AI)
  themes.ts        Theme definitions and per-template overrides
  starters.ts      Starter templates and preview sample data
  render/
    inline.ts      Escaping, safe URLs and the inline text syntax
    mjml.ts        Blocks → MJML
    index.ts       MJML → HTML, plain text, merge tags and design warnings
  db.ts            SQLite store with version history
  ai.ts            Claude-powered generate and refine
  app.ts           Fastify routes
  server.ts        Entry point
tests/             Vitest suites for rendering, API and AI request shape
scripts/gallery.ts Renders all starters to ./gallery
```
