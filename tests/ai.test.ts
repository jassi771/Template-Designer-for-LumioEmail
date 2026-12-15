import { describe, expect, it } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { AiError, ClaudeDesigner } from "../src/ai.js";
import { STARTERS } from "../src/starters.js";

/** Minimal stand-in for the SDK client that records the request it receives. */
function stubClient(response: Record<string, unknown>) {
  const requests: Record<string, unknown>[] = [];
  const client = {
    beta: {
      messages: {
        parse: async (req: Record<string, unknown>) => {
          requests.push(req);
          return response;
        },
      },
    },
  } as unknown as Anthropic;
  return { client, requests };
}

describe("ClaudeDesigner", () => {
  const doc = STARTERS[0]!.document;

  it("sends a structured-output request with refusal fallback", async () => {
    const { client, requests } = stubClient({ stop_reason: "end_turn", parsed_output: doc });
    const result = await new ClaudeDesigner({ client }).generate({ prompt: "Welcome email for a yoga studio", themeId: "forest" });
    expect(result).toEqual(doc);
    const req = requests[0]!;
    expect(req.model).toBe("claude-opus-5-5");
    expect(req.fallbacks).toBe("default");
    expect(req.betas).toEqual(["server-side-fallback-2026-07-01"]);
    expect((req.output_config as { format: { type: string } }).format.type).toBe("json_schema");
    expect(JSON.stringify(req.messages)).toContain("forest");
  });

  it("reports refusals and truncation", async () => {
    const refused = new ClaudeDesigner({ client: stubClient({ stop_reason: "refusal", parsed_output: null }).client });
    await expect(refused.generate({ prompt: "x" })).rejects.toMatchObject({ code: "refused", status: 422 });
    const cut = new ClaudeDesigner({ client: stubClient({ stop_reason: "max_tokens", parsed_output: null }).client });
    await expect(cut.refine({ document: doc, instruction: "x" })).rejects.toBeInstanceOf(AiError);
  });
});
