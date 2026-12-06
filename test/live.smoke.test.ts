/**
 * Optional live smoke test. Skipped unless GROK_GROUND_LIVE=1 and an API key
 * is present. Never enabled in CI by default.
 */
import { describe, expect, it } from "vitest";
import { ask } from "../src/ask.js";
import { checkPacket } from "../src/check.js";

const live =
  process.env.GROK_GROUND_LIVE === "1" &&
  Boolean(process.env.XAI_API_KEY || process.env.GROK_API_KEY);

describe.runIf(live)("live smoke", () => {
  it("asks with a provided source and produces a checkable packet", async () => {
    const packet = await ask({
      question: "According to the provided source, what Node version is required?",
      sources: [
        {
          id: "sdk-docs",
          url: "https://docs.grok.com/developers/sdk/typescript",
          text: "Requirements: Node.js 22.13 or later. Install with npm install @grok/sdk.",
        },
      ],
      reasoningEffort: "low",
    });
    expect(packet.answer.length).toBeGreaterThan(0);
    expect(packet.claims.length).toBeGreaterThan(0);
    const result = checkPacket(packet);
    expect(result.ok).toBe(true);
  }, 120_000);
});
