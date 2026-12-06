import { describe, expect, it } from "vitest";
import { PacketParseError } from "../src/errors.js";
import { createEmptyPacket, parsePacket } from "../src/packet.js";

describe("parsePacket", () => {
  it("accepts a minimal valid packet", () => {
    const packet = parsePacket({
      version: 1,
      question: "q",
      answer: "a",
      claims: [],
      citations: [],
      uncoveredClaims: [],
      model: "fixture",
      timestamp: "2026-12-07T00:00:00.000Z",
    });
    expect(packet.version).toBe(1);
    expect(packet.claims).toEqual([]);
  });

  it("rejects wrong version", () => {
    expect(() =>
      parsePacket({
        version: 99,
        question: "q",
        answer: "a",
        claims: [],
        citations: [],
        model: "fixture",
        timestamp: "2026-12-07T00:00:00.000Z",
      }),
    ).toThrow(PacketParseError);
  });

  it("rejects missing fields", () => {
    expect(() => parsePacket({ version: 1 })).toThrow(PacketParseError);
  });

  it("defaults citation origin when omitted", () => {
    const packet = parsePacket({
      version: 1,
      question: "q",
      answer: "a",
      claims: [],
      citations: [{ id: "c1", quote: "enough text here" }],
      model: "fixture",
      timestamp: "2026-12-07T00:00:00.000Z",
    });
    expect(packet.citations[0]?.origin).toBe("model");
  });
});

describe("createEmptyPacket", () => {
  it("fills defaults", () => {
    const p = createEmptyPacket({ question: "hello" });
    expect(p.version).toBe(1);
    expect(p.answer).toBe("");
    expect(p.model).toBe("fixture");
    expect(p.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
