import { describe, expect, it } from "vitest";
import { alignClaims, realignPacket } from "../src/align.js";
import type { Citation, Claim, GroundPacket } from "../src/types.js";

const citations: Citation[] = [
  {
    id: "c1",
    url: "https://example.com/a",
    quote: "Node.js 22.13 or later",
    locator: "Requirements",
    origin: "provided_source",
  },
  {
    id: "c2",
    quote: "short",
    origin: "model",
  },
];

describe("alignClaims", () => {
  it("passes when every claim has a valid citation", () => {
    const claims: Claim[] = [
      { id: "claim-1", text: "Needs Node 22.13+", citationIds: ["c1"] },
    ];
    const result = alignClaims(claims, citations);
    expect(result.ok).toBe(true);
    expect(result.uncoveredClaims).toEqual([]);
  });

  it("flags missing citation ids", () => {
    const claims: Claim[] = [
      { id: "claim-1", text: "Unsupported claim", citationIds: [] },
    ];
    const result = alignClaims(claims, citations);
    expect(result.ok).toBe(false);
    expect(result.uncoveredClaims[0]?.reasons).toContain("missing_citation");
  });

  it("flags unknown citation ids", () => {
    const claims: Claim[] = [
      { id: "claim-1", text: "Bad ref", citationIds: ["nope"] },
    ];
    const result = alignClaims(claims, citations);
    expect(result.uncoveredClaims[0]?.reasons).toContain("unknown_citation_id");
  });

  it("flags empty / too-short quotes", () => {
    const claims: Claim[] = [
      { id: "claim-1", text: "Weak quote", citationIds: ["c2"] },
    ];
    const result = alignClaims(claims, citations, { minQuoteLength: 8 });
    expect(result.uncoveredClaims[0]?.reasons).toContain("empty_quote");
  });

  it("strict mode requires locators", () => {
    const claims: Claim[] = [
      { id: "claim-1", text: "No locator", citationIds: ["c2"] },
    ];
    const longQuote: Citation[] = [
      { id: "c2", quote: "long enough quote here", origin: "model" },
    ];
    const result = alignClaims(claims, longQuote, { strict: true });
    expect(result.uncoveredClaims[0]?.reasons).toContain("weak_locator");
  });

  it("can require url or sourceId", () => {
    const claims: Claim[] = [
      { id: "claim-1", text: "No url", citationIds: ["c2"] },
    ];
    const longQuote: Citation[] = [
      { id: "c2", quote: "long enough quote here", origin: "model" },
    ];
    const result = alignClaims(claims, longQuote, {
      requireUrlOrSource: true,
      minQuoteLength: 8,
    });
    expect(result.uncoveredClaims[0]?.reasons).toContain("url_required");
  });
});

describe("realignPacket", () => {
  it("rewrites uncoveredClaims on the packet", () => {
    const packet: GroundPacket = {
      version: 1,
      question: "q",
      answer: "a",
      claims: [{ id: "claim-1", text: "x", citationIds: [] }],
      citations: [],
      uncoveredClaims: [],
      model: "fixture",
      timestamp: "2026-12-07T00:00:00.000Z",
    };
    const next = realignPacket(packet);
    expect(next.uncoveredClaims).toHaveLength(1);
    expect(packet.uncoveredClaims).toHaveLength(0);
  });
});
