import { describe, expect, it } from "vitest";
import { ask } from "../src/ask.js";
import { createFakeClient } from "../src/client.js";
import { checkPacket } from "../src/check.js";

describe("ask with fake client", () => {
  it("builds an aligned packet from model output + sources", async () => {
    const client = createFakeClient(async ({ question, sources }) => ({
      output: {
        answer: "Node 22.13+ is required.",
        claims: [
          {
            id: "claim-1",
            text: "Node.js 22.13 or later is required.",
            citationIds: [sources[0]?.id ?? "src-1"],
          },
        ],
        citations: [
          {
            id: sources[0]?.id ?? "src-1",
            sourceId: sources[0]?.id,
            url: sources[0]?.url,
            quote: "Node.js 22.13 or later",
            locator: "Requirements",
          },
        ],
      },
      model: "fixture-model",
      apiCitations: [],
      requestId: "req-test",
    }));

    const packet = await ask(
      {
        question: "What Node version is required?",
        sources: [
          {
            id: "sdk-docs",
            url: "https://docs.grok.com/developers/sdk/typescript",
            text: "Requirements: Node.js 22.13 or later.",
          },
        ],
      },
      { client },
    );

    expect(packet.model).toBe("fixture-model");
    expect(packet.question).toContain("Node");
    expect(packet.claims).toHaveLength(1);
    expect(packet.meta?.requestId).toBe("req-test");
    const checked = checkPacket(packet);
    expect(checked.ok).toBe(true);
  });

  it("marks uncovered claims when the fake returns unbound claims", async () => {
    const client = createFakeClient(async () => ({
      output: {
        answer: "Something inventied.",
        claims: [
          { id: "claim-1", text: "Invented fact.", citationIds: [] },
        ],
        citations: [],
      },
      model: "fixture-model",
      apiCitations: [],
    }));

    const packet = await ask({ question: "Invent something?" }, { client });
    expect(packet.uncoveredClaims).toHaveLength(1);
    expect(checkPacket(packet).ok).toBe(false);
  });

  it("fetches source URLs via injectable fetchText", async () => {
    const client = createFakeClient(async ({ sources }) => ({
      output: {
        answer: "Fetched.",
        claims: [
          {
            id: "claim-1",
            text: "Doc says hello.",
            citationIds: ["url-1"],
          },
        ],
        citations: [
          {
            id: "url-1",
            sourceId: "url-1",
            quote: "hello world evidence",
            locator: "body",
          },
        ],
      },
      model: "fixture-model",
      apiCitations: ["https://example.com/doc"],
    }));

    const packet = await ask(
      {
        question: "What does the doc say?",
        sourceUrls: ["https://example.com/doc"],
      },
      {
        client,
        fetchText: async (url) => {
          expect(url).toBe("https://example.com/doc");
          return "hello world evidence from the page";
        },
      },
    );

    expect(packet.sources?.[0]?.id).toBe("url-1");
    expect(packet.sources?.[0]?.text).toContain("hello world");
    expect(checkPacket(packet).ok).toBe(true);
  });
});
