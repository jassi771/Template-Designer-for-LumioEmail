import type { Effort } from "./ai.js";

export interface Config {
  port: number;
  host: string;
  databasePath: string;
  apiKey?: string;
  corsOrigins?: string[];
  claudeModel: string;
  aiEffort: Effort;
}

const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];

export function loadConfig(env = process.env): Config {
  const effort = (env.AI_EFFORT ?? "medium") as Effort;
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? "0.0.0.0",
    databasePath: env.DATABASE_PATH ?? "./data/templates.db",
    apiKey: env.API_KEY || undefined,
    corsOrigins: env.CORS_ORIGINS ? env.CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
    claudeModel: env.CLAUDE_MODEL ?? "claude-opus-5-5",
    aiEffort: EFFORTS.includes(effort) ? effort : "medium",
  };
}
