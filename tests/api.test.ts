import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { AiError, type Designer } from "../src/ai.js";
import { buildApp } from "../src/app.js";
import { TemplateStore } from "../src/db.js";
import type { TemplateDocument } from "../src/schema.js";

const doc: TemplateDocument = {
  name: "Launch",
  subject: "We launched",
  preheader: "Read all about it",
  themeId: "midnight",
  blocks: [
    { type: "hero", heading: "It's here" },
    { type: "footer", companyName: "Acme" },
  ],
};

class FakeDesigner implements Designer {
  calls: string[] = [];
  async generate({ prompt }: { prompt: string }) {
    this.calls.push(prompt);
    if (prompt.includes("refuse")) throw new AiError("declined", "refused", 422);
    return { ...doc, name: "Generated" };
  }
  async refine({ document, instruction }: { document: TemplateDocument; instruction: string }) {
    this.calls.push(instruction);
    return { ...document, themeId: "sunset" as const };
  }
}

let app: FastifyInstance;
let store: TemplateStore;
let designer: FakeDesigner;

beforeEach(async () => {
  store = new TemplateStore(":memory:");
  designer = new FakeDesigner();
  app = await buildApp({ store, designer });
});
afterEach(async () => {
  await app.close();
  store.close();
});

describe("catalog", () => {
  it("lists themes, starters, blocks and the schema", async () => {
    expect((await app.inject("/health")).json()).toEqual({ status: "ok", ai: true });
    expect((await app.inject("/themes")).json().themes).toHaveLength(6);
    expect((await app.inject("/starters")).json().starters.length).toBeGreaterThanOrEqual(6);
    expect((await app.inject("/blocks")).json().blocks.map((b: { type: string }) => b.type)).toContain("hero");
    expect((await app.inject("/schema")).json().document.type).toBe("object");
    expect((await app.inject("/themes/nope")).statusCode).toBe(404);
  });

  it("previews starters and themes as HTML with sample data", async () => {
    const r = await app.inject("/starters/welcome/preview?theme=forest");
    expect(r.headers["content-type"]).toContain("text/html");
    expect(r.body).toContain("Hi Alex");
    expect((await app.inject("/themes/sunset/preview")).statusCode).toBe(200);
  });
});

describe("render", () => {
  it("renders JSON, HTML and text", async () => {
    const json = await app.inject({ method: "POST", url: "/render", payload: { document: doc } });
    expect(json.statusCode).toBe(200);
    expect(json.json().html).toContain("It&#39;s here");
    const text = await app.inject({ method: "POST", url: "/render?format=text", payload: { document: doc } });
    expect(text.body).toContain("It's here");
  });

  it("rejects invalid documents with field paths", async () => {
    const r = await app.inject({ method: "POST", url: "/render", payload: { document: { ...doc, blocks: [{ type: "bogus" }] } } });
    expect(r.statusCode).toBe(400);
    expect(r.json().details[0].path).toContain("blocks");
  });
});

describe("templates", () => {
  it("supports create, read, patch, versions, restore, duplicate and delete", async () => {
    const created = await app.inject({ method: "POST", url: "/templates", payload: { document: doc } });
    expect(created.statusCode).toBe(201);
    const { id, version } = created.json();
    expect(version).toBe(1);

    const patched = await app.inject({ method: "PATCH", url: `/templates/${id}`, payload: { subject: "New subject", style: { primary: "#ff0055" } } });
    expect(patched.json().version).toBe(2);
    expect(patched.json().document.subject).toBe("New subject");
    expect(patched.json().document.style.primary).toBe("#ff0055");

    const stale = await app.inject({ method: "PUT", url: `/templates/${id}`, payload: { document: doc, version: 1 } });
    expect(stale.statusCode).toBe(409);

    const versions = await app.inject(`/templates/${id}/versions`);
    expect(versions.json().versions.map((v: { version: number }) => v.version)).toEqual([2, 1]);

    const restored = await app.inject({ method: "POST", url: `/templates/${id}/versions/1/restore` });
    expect(restored.json().document.subject).toBe("We launched");
    expect(restored.json().version).toBe(3);

    const preview = await app.inject(`/templates/${id}/preview`);
    expect(preview.body).toContain("<!doctype html>");

    const dup = await app.inject({ method: "POST", url: `/templates/${id}/duplicate`, payload: {} });
    expect(dup.json().document.name).toBe("Launch (copy)");

    const list = await app.inject("/templates?search=copy");
    expect(list.json().total).toBe(1);

    expect((await app.inject({ method: "DELETE", url: `/templates/${id}` })).statusCode).toBe(204);
    expect((await app.inject(`/templates/${id}`)).statusCode).toBe(404);
  });

  it("creates from a starter with a theme override", async () => {
    const r = await app.inject({ method: "POST", url: "/templates", payload: { starterId: "flash-sale", themeId: "minimal", name: "Spring sale" } });
    expect(r.statusCode).toBe(201);
    expect(r.json().document.themeId).toBe("minimal");
    expect(r.json().document.name).toBe("Spring sale");
  });
});

describe("ai", () => {
  it("generates, saves and refines templates", async () => {
    const gen = await app.inject({ method: "POST", url: "/ai/generate", payload: { prompt: "A launch email for our new app" } });
    expect(gen.statusCode).toBe(200);
    expect(gen.json().document.name).toBe("Generated");
    expect(gen.json().render.html).toContain("<!doctype html>");

    const saved = await app.inject({ method: "POST", url: "/ai/generate", payload: { prompt: "A launch email for our new app", save: true } });
    expect(saved.statusCode).toBe(201);

    const refined = await app.inject({ method: "POST", url: `/templates/${saved.json().id}/ai/refine`, payload: { instruction: "Make it warmer" } });
    expect(refined.json().document.themeId).toBe("sunset");
    expect(refined.json().version).toBe(2);
  });

  it("maps AI refusals to 422", async () => {
    const r = await app.inject({ method: "POST", url: "/ai/generate", payload: { prompt: "please refuse this one" } });
    expect(r.statusCode).toBe(422);
    expect(r.json().code).toBe("refused");
  });

  it("returns 503 when AI is not configured", async () => {
    const noAi = await buildApp({ store });
    const r = await noAi.inject({ method: "POST", url: "/ai/generate", payload: { prompt: "A launch email for our new app" } });
    expect(r.statusCode).toBe(503);
    await noAi.close();
  });
});

describe("auth", () => {
  it("requires the API key when configured", async () => {
    const secured = await buildApp({ store, apiKey: "s3cret" });
    expect((await secured.inject("/health")).statusCode).toBe(200);
    expect((await secured.inject("/themes")).statusCode).toBe(401);
    expect((await secured.inject({ url: "/themes", headers: { authorization: "Bearer s3cret" } })).statusCode).toBe(200);
    expect((await secured.inject({ url: "/themes", headers: { "x-api-key": "s3cret" } })).statusCode).toBe(200);
    await secured.close();
  });
});
