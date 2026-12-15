import { ClaudeDesigner, hasAnthropicCredentials } from "./ai.js";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { TemplateStore } from "./db.js";

const config = loadConfig();
const store = new TemplateStore(config.databasePath);
const designer = hasAnthropicCredentials()
  ? new ClaudeDesigner({ model: config.claudeModel, effort: config.aiEffort })
  : undefined;

const app = await buildApp({
  store,
  designer,
  apiKey: config.apiKey,
  corsOrigins: config.corsOrigins,
  logger: true,
});

if (!designer) app.log.warn("ANTHROPIC_API_KEY is not set: /ai endpoints are disabled.");
if (!config.apiKey) app.log.warn("API_KEY is not set: the API is open to anyone who can reach it.");

const shutdown = async () => {
  await app.close();
  store.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await app.listen({ port: config.port, host: config.host });
