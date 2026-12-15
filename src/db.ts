import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { TemplateDocument } from "./schema.js";

export interface TemplateRecord {
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  document: TemplateDocument;
}

export interface TemplateSummary {
  id: string;
  name: string;
  subject: string;
  themeId: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface VersionSummary {
  version: number;
  createdAt: string;
  name: string;
  subject: string;
}

interface Row {
  id: string;
  name: string;
  subject: string;
  theme_id: string;
  document: string;
  version: number;
  created_at: string;
  updated_at: string;
}

/**
 * SQLite-backed template store. Every save keeps the previous document in
 * template_versions so edits can be reviewed and rolled back.
 */
export class TemplateStore {
  private db: Database.Database;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS templates (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        subject TEXT NOT NULL,
        theme_id TEXT NOT NULL,
        document TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS templates_updated ON templates(updated_at DESC);
      CREATE TABLE IF NOT EXISTS template_versions (
        template_id TEXT NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
        version INTEGER NOT NULL,
        document TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (template_id, version)
      );
    `);
  }

  close() {
    this.db.close();
  }

  list(opts: { limit: number; offset: number; search?: string; themeId?: string }): { items: TemplateSummary[]; total: number } {
    const where: string[] = [];
    const params: Record<string, unknown> = { limit: opts.limit, offset: opts.offset };
    if (opts.search) {
      where.push("(name LIKE @search OR subject LIKE @search)");
      params.search = `%${opts.search}%`;
    }
    if (opts.themeId) {
      where.push("theme_id = @themeId");
      params.themeId = opts.themeId;
    }
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const rows = this.db
      .prepare(`SELECT * FROM templates ${clause} ORDER BY updated_at DESC LIMIT @limit OFFSET @offset`)
      .all(params) as Row[];
    const { total } = this.db.prepare(`SELECT COUNT(*) AS total FROM templates ${clause}`).get(params) as { total: number };
    return {
      total,
      items: rows.map((r) => ({
        id: r.id,
        name: r.name,
        subject: r.subject,
        themeId: r.theme_id,
        version: r.version,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
    };
  }

  get(id: string): TemplateRecord | undefined {
    const row = this.db.prepare("SELECT * FROM templates WHERE id = ?").get(id) as Row | undefined;
    return row && toRecord(row);
  }

  create(doc: TemplateDocument): TemplateRecord {
    const now = new Date().toISOString();
    const id = randomUUID();
    const json = JSON.stringify(doc);
    this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO templates (id, name, subject, theme_id, document, version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
        )
        .run(id, doc.name, doc.subject, doc.themeId, json, now, now);
      this.db.prepare("INSERT INTO template_versions VALUES (?, 1, ?, ?)").run(id, json, now);
    })();
    return this.get(id)!;
  }

  /**
   * Replaces a template's document. When expectedVersion is given and does not
   * match, nothing is written and "conflict" is returned (optimistic locking).
   */
  update(id: string, doc: TemplateDocument, expectedVersion?: number): TemplateRecord | "not_found" | "conflict" {
    const now = new Date().toISOString();
    const json = JSON.stringify(doc);
    return this.db.transaction(() => {
      const current = this.db.prepare("SELECT version FROM templates WHERE id = ?").get(id) as { version: number } | undefined;
      if (!current) return "not_found" as const;
      if (expectedVersion !== undefined && expectedVersion !== current.version) return "conflict" as const;
      const version = current.version + 1;
      this.db
        .prepare("UPDATE templates SET name = ?, subject = ?, theme_id = ?, document = ?, version = ?, updated_at = ? WHERE id = ?")
        .run(doc.name, doc.subject, doc.themeId, json, version, now, id);
      this.db.prepare("INSERT INTO template_versions VALUES (?, ?, ?, ?)").run(id, version, json, now);
      return this.get(id)!;
    })();
  }

  delete(id: string): boolean {
    return this.db.prepare("DELETE FROM templates WHERE id = ?").run(id).changes > 0;
  }

  versions(id: string): VersionSummary[] {
    const rows = this.db
      .prepare("SELECT version, document, created_at FROM template_versions WHERE template_id = ? ORDER BY version DESC")
      .all(id) as { version: number; document: string; created_at: string }[];
    return rows.map((r) => {
      const doc = JSON.parse(r.document) as TemplateDocument;
      return { version: r.version, createdAt: r.created_at, name: doc.name, subject: doc.subject };
    });
  }

  getVersion(id: string, version: number): TemplateDocument | undefined {
    const row = this.db
      .prepare("SELECT document FROM template_versions WHERE template_id = ? AND version = ?")
      .get(id, version) as { document: string } | undefined;
    return row && TemplateDocument.parse(JSON.parse(row.document));
  }
}

function toRecord(r: Row): TemplateRecord {
  return {
    id: r.id,
    version: r.version,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    document: TemplateDocument.parse(JSON.parse(r.document)),
  };
}
