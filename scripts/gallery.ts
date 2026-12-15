/**
 * Renders every starter template to ./gallery/<id>.html plus an index page,
 * so designs can be reviewed in a browser without running the API.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { renderTemplate } from "../src/render/index.js";
import { SAMPLE_DATA, STARTERS } from "../src/starters.js";

const out = "gallery";
mkdirSync(out, { recursive: true });
const cards: string[] = [];
for (const s of STARTERS) {
  const r = await renderTemplate(s.document, { data: SAMPLE_DATA });
  writeFileSync(`${out}/${s.id}.html`, r.html);
  cards.push(`<li><a href="${s.id}.html">${s.name}</a> (${s.document.themeId}, ${Math.round(r.sizeBytes / 1024)} KB)${r.warnings.length ? ` <small>${r.warnings.join("; ")}</small>` : ""}</li>`);
  console.log(`${s.id}: ${Math.round(r.sizeBytes / 1024)} KB, ${r.warnings.length} warnings`, r.warnings);
}
writeFileSync(`${out}/index.html`, `<!doctype html><meta charset="utf-8"><title>Starter gallery</title><ul>${cards.join("")}</ul>`);
