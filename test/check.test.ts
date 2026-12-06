import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkPacket, checkPacketFile, formatCheckReport } from "../src/check.js";
import { parsePacket, readPacketFile } from "../src/packet.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("checkPacketFile", () => {
  it("passes the examples/pass fixture", async () => {
    const result = await checkPacketFile(join(root, "examples/pass/packet.json"));
    expect(result.ok).toBe(true);
    expect(result.uncoveredClaims).toEqual([]);
    expect(formatCheckReport(result)).toMatch(/^ok:/);
  });

  it("fails the examples/fail fixture", async () => {
    const result = await checkPacketFile(join(root, "examples/fail/packet.json"));
    expect(result.ok).toBe(false);
    expect(result.uncoveredClaims.length).toBeGreaterThanOrEqual(2);
    const reasons = result.uncoveredClaims.flatMap((u) => u.reasons);
    expect(reasons).toContain("missing_citation");
    expect(reasons).toContain("unknown_citation_id");
    expect(formatCheckReport(result)).toMatch(/^fail:/);
  });

  it("strict mode can fail a previously-passing packet lacking locators", async () => {
    const raw = await readPacketFile(join(root, "examples/pass/packet.json"));
    const packet = parsePacket(raw);
    // Strip locators
    packet.citations = packet.citations.map((c) => {
      const { locator: _locator, ...rest } = c;
      return rest;
    });
    const loose = checkPacket(packet);
    expect(loose.ok).toBe(true);
    const strict = checkPacket(packet, { strict: true });
    expect(strict.ok).toBe(false);
    expect(strict.uncoveredClaims[0]?.reasons).toContain("weak_locator");
  });
});
