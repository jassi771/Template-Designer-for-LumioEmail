import cors from "@fastify/cors";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { AiError, type Designer } from "./ai.js";
import type { TemplateStore } from "./db.js";
import { renderTemplate } from "./render/index.js";
import { Block, StyleOverrides, TemplateDocument, ThemeId } from "./schema.js";
import { getStarter, SAMPLE_DATA, STARTERS } from "./starters.js";
import { listThemes, THEMES } from "./themes.js";

export interface AppDeps {
  store: TemplateStore;
  /** Undefined when no Anthropic credentials are configured; /ai routes then return 503. */
  designer?: Designer;
  apiKey?: string;
  corsOrigins?: string[];
  logger?: boolean;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const r = schema.safeParse(value);
  if (!r.success) {
    throw new HttpError(
      400,
      "Validation failed",
      r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  return r.data;
}

const IdParams = z.object({ id: z.string() });
const MergeData = z.record(z.string(), z.string());
const PreviewQuery = z.object({
  sample: z.enum(["true", "false", "1", "0"]).optional(),
  theme: ThemeId.optional(),
});
const useSample = (q: { sample?: string }) => q.sample === "true" || q.sample === "1";

const PatchBody = z.object({
  name: z.string().min(1).max(200).optional(),
  subject: z.string().max(300).optional(),
  preheader: z.string().max(300).optional(),
  themeId: ThemeId.optional(),
  style: StyleOverrides.nullable().optional(),
  blocks: z.array(Block).min(1).max(60).optional(),
  version: z.number().int().optional(),
});

const CreateBody = z.union([
  z.object({ document: TemplateDocument }),
  z.object({ starterId: z.string(), name: z.string().min(1).max(200).optional(), themeId: ThemeId.optional() }),
]);

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({ logger: deps.logger ?? false, bodyLimit: 2 * 1024 * 1024 });
  const { store } = deps;

  await app.register(cors, { origin: deps.corsOrigins ?? true });

  // Optional shared-secret auth for every route except /health.
  if (deps.apiKey) {
    const expected = Buffer.from(deps.apiKey);
    app.addHook("onRequest", async (req: FastifyRequest) => {
      if (req.url === "/health") return;
      const header = req.headers["x-api-key"] ?? req.headers.authorization?.replace(/^Bearer\s+/i, "");
      const given = Buffer.from(typeof header === "string" ? header : "");
      if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
        throw new HttpError(401, "Missing or invalid API key");
      }
    });
  }

  app.setErrorHandler((err: unknown, _req, reply) => {
    if (err instanceof HttpError) {
      return reply.status(err.status).send({ error: err.message, details: err.details });
    }
    if (err instanceof AiError) {
      return reply.status(err.status).send({ error: err.message, code: err.code });
    }
    const e = err as { statusCode?: number; message?: string };
    if (e.statusCode && e.statusCode < 500) return reply.status(e.statusCode).send({ error: e.message });
    app.log.error(err);
    return reply.status(500).send({ error: "Internal server error" });
  });

  const requireTemplate = (id: string) => {
    const t = store.get(id);
    if (!t) throw new HttpError(404, "Template not found");
    return t;
  };
  const requireDesigner = () => {
    if (!deps.designer) throw new HttpError(503, "AI features are disabled. Set ANTHROPIC_API_KEY to enable them.");
    return deps.designer;
  };
  const sendHtml = (reply: FastifyReply, html: string) => reply.type("text/html; charset=utf-8").send(html);

  // ---- Meta ---------------------------------------------------------------
  app.get("/health", async () => ({ status: "ok", ai: Boolean(deps.designer) }));

  app.get("/schema", async () => ({
    document: z.toJSONSchema(TemplateDocument),
    inlineSyntax: "**bold**, *italic*, [label](url), {{merge_tag}}, blank line = new paragraph, '- ' = bullet",
  }));

  app.get("/blocks", async () => ({
    blocks: Block.options.map((b) => ({ type: b.shape.type.value, schema: z.toJSONSchema(b) })),
  }));

  // ---- Themes -------------------------------------------------------------
  app.get("/themes", async () => ({ themes: listThemes() }));

  app.get("/themes/:id", async (req) => {
    const { id } = parse(IdParams, req.params);
    const theme = THEMES[id as ThemeId];
    if (!theme) throw new HttpError(404, "Theme not found");
    return theme;
  });

  /** Shows a theme by rendering the welcome starter in it. */
  app.get("/themes/:id/preview", async (req, reply) => {
    const { id } = parse(IdParams, req.params);
    const themeId = parse(ThemeId, id);
    const doc = { ...getStarter("welcome")!.document, themeId };
    const r = await renderTemplate(doc, { data: SAMPLE_DATA });
    return sendHtml(reply, r.html);
  });

  // ---- Starters -----------------------------------------------------------
  app.get("/starters", async () => ({
    starters: STARTERS.map(({ document, ...meta }) => ({ ...meta, themeId: document.themeId, subject: document.subject })),
  }));

  app.get("/starters/:id", async (req) => {
    const { id } = parse(IdParams, req.params);
    const s = getStarter(id);
    if (!s) throw new HttpError(404, "Starter not found");
    return s;
  });

  app.get("/starters/:id/preview", async (req, reply) => {
    const { id } = parse(IdParams, req.params);
    const q = parse(PreviewQuery, req.query);
    const s = getStarter(id);
    if (!s) throw new HttpError(404, "Starter not found");
    const doc = q.theme ? { ...s.document, themeId: q.theme } : s.document;
    const r = await renderTemplate(doc, { data: q.sample === undefined || useSample(q) ? SAMPLE_DATA : undefined });
    return sendHtml(reply, r.html);
  });

  // ---- Stateless render ---------------------------------------------------
  app.post("/render", async (req, reply) => {
    const body = parse(z.object({ document: TemplateDocument, data: MergeData.optional() }), req.body);
    const q = parse(z.object({ format: z.enum(["json", "html", "text", "mjml"]).optional() }), req.query);
    const r = await renderTemplate(body.document, { data: body.data });
    if (q.format === "html") return sendHtml(reply, r.html);
    if (q.format === "text") return reply.type("text/plain; charset=utf-8").send(r.text);
    if (q.format === "mjml") return reply.type("text/plain; charset=utf-8").send(r.mjml);
    return r;
  });

  // ---- Templates ----------------------------------------------------------
  app.get("/templates", async (req) => {
    const q = parse(
      z.object({
        limit: z.coerce.number().int().min(1).max(100).optional(),
        offset: z.coerce.number().int().min(0).optional(),
        search: z.string().max(200).optional(),
        themeId: ThemeId.optional(),
      }),
      req.query,
    );
    return store.list({ limit: q.limit ?? 20, offset: q.offset ?? 0, search: q.search, themeId: q.themeId });
  });

  app.post("/templates", async (req, reply) => {
    const body = parse(CreateBody, req.body);
    let doc: TemplateDocument;
    if ("document" in body) {
      doc = body.document;
    } else {
      const s = getStarter(body.starterId);
      if (!s) throw new HttpError(400, `Unknown starterId "${body.starterId}"`);
      doc = { ...structuredClone(s.document), name: body.name ?? s.document.name, themeId: body.themeId ?? s.document.themeId };
    }
    return reply.status(201).send(store.create(doc));
  });

  app.get("/templates/:id", async (req) => requireTemplate(parse(IdParams, req.params).id));

  app.put("/templates/:id", async (req) => {
    const { id } = parse(IdParams, req.params);
    const body = parse(z.object({ document: TemplateDocument, version: z.number().int().optional() }), req.body);
    return saveOrFail(store.update(id, body.document, body.version));
  });

  app.patch("/templates/:id", async (req) => {
    const { id } = parse(IdParams, req.params);
    const { version, style, ...changes } = parse(PatchBody, req.body);
    const current = requireTemplate(id).document;
    const merged: Record<string, unknown> = { ...current, ...changes };
    if (style === null) delete merged.style;
    else if (style) merged.style = { ...current.style, ...style };
    return saveOrFail(store.update(id, parse(TemplateDocument, merged), version));
  });

  app.delete("/templates/:id", async (req, reply) => {
    const { id } = parse(IdParams, req.params);
    if (!store.delete(id)) throw new HttpError(404, "Template not found");
    return reply.status(204).send();
  });

  app.post("/templates/:id/duplicate", async (req, reply) => {
    const { id } = parse(IdParams, req.params);
    const src = requireTemplate(id).document;
    const name = parse(z.object({ name: z.string().min(1).max(200).optional() }), req.body ?? {}).name;
    return reply.status(201).send(store.create({ ...src, name: name ?? `${src.name} (copy)`.slice(0, 200) }));
  });

  app.get("/templates/:id/render", async (req) => {
    const { id } = parse(IdParams, req.params);
    const q = parse(PreviewQuery, req.query);
    return renderTemplate(requireTemplate(id).document, { data: useSample(q) ? SAMPLE_DATA : undefined });
  });

  app.get("/templates/:id/preview", async (req, reply) => {
    const { id } = parse(IdParams, req.params);
    const q = parse(PreviewQuery, req.query);
    const doc = requireTemplate(id).document;
    const r = await renderTemplate(q.theme ? { ...doc, themeId: q.theme } : doc, { data: useSample(q) ? SAMPLE_DATA : undefined });
    return sendHtml(reply, r.html);
  });

  app.get("/templates/:id/versions", async (req) => {
    const { id } = parse(IdParams, req.params);
    requireTemplate(id);
    return { versions: store.versions(id) };
  });

  app.post("/templates/:id/versions/:version/restore", async (req) => {
    const { id, version } = parse(z.object({ id: z.string(), version: z.coerce.number().int() }), req.params);
    requireTemplate(id);
    const doc = store.getVersion(id, version);
    if (!doc) throw new HttpError(404, "Version not found");
    return saveOrFail(store.update(id, doc));
  });

  // ---- AI -----------------------------------------------------------------
  app.post("/ai/generate", async (req, reply) => {
    const body = parse(
      z.object({
        prompt: z.string().min(10).max(4000),
        themeId: ThemeId.optional(),
        brandName: z.string().max(100).optional(),
        save: z.boolean().optional(),
      }),
      req.body,
    );
    const doc = await requireDesigner().generate(body);
    if (body.save) return reply.status(201).send(store.create(doc));
    return { document: doc, render: await renderTemplate(doc) };
  });

  app.post("/ai/refine", async (req) => {
    const body = parse(z.object({ document: TemplateDocument, instruction: z.string().min(3).max(2000) }), req.body);
    const doc = await requireDesigner().refine(body);
    return { document: doc, render: await renderTemplate(doc) };
  });

  app.post("/templates/:id/ai/refine", async (req) => {
    const { id } = parse(IdParams, req.params);
    const body = parse(z.object({ instruction: z.string().min(3).max(2000), version: z.number().int().optional() }), req.body);
    const current = requireTemplate(id);
    const doc = await requireDesigner().refine({ document: current.document, instruction: body.instruction });
    return saveOrFail(store.update(id, doc, body.version ?? current.version));
  });

  return app;
}

function saveOrFail<T>(result: T | "not_found" | "conflict"): T {
  if (result === "not_found") throw new HttpError(404, "Template not found");
  if (result === "conflict") throw new HttpError(409, "Template was changed by someone else; reload and try again");
  return result;
}
