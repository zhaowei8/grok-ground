import { alignClaims } from "./align.js";
import { CheckFailedError } from "./errors.js";
import { parsePacket, readPacketFile } from "./packet.js";
import type { AlignOptions, CheckResult, GroundPacket } from "./types.js";

export interface CheckOptions extends AlignOptions {
  /** When true, throw CheckFailedError if uncovered. Default false. */
  throwOnFail?: boolean;
}

/**
 * Validate that every factual claim in a packet is bound to a usable citation.
 */
export function checkPacket(
  packet: GroundPacket,
  options: CheckOptions = {},
): CheckResult {
  const { uncoveredClaims, ok } = alignClaims(
    packet.claims,
    packet.citations,
    options,
  );

  const aligned: GroundPacket = { ...packet, uncoveredClaims };
  const summary = ok
    ? `ok: ${packet.claims.length} claim(s) covered by ${packet.citations.length} citation(s)`
    : `fail: ${uncoveredClaims.length} uncovered claim(s) of ${packet.claims.length}`;

  const result: CheckResult = {
    ok,
    packet: aligned,
    uncoveredClaims,
    summary,
  };

  if (!ok && options.throwOnFail) {
    throw new CheckFailedError(summary, uncoveredClaims.length);
  }

  return result;
}

/** Load a packet from disk (JSON) and check it. */
export async function checkPacketFile(
  path: string,
  options: CheckOptions = {},
): Promise<CheckResult> {
  const raw = await readPacketFile(path);
  const packet = parsePacket(raw);
  return checkPacket(packet, options);
}

/** Format a human-readable check report for CLI / CI logs. */
export function formatCheckReport(result: CheckResult): string {
  const lines: string[] = [result.summary];
  if (!result.ok) {
    for (const u of result.uncoveredClaims) {
      lines.push(
        `  - [${u.claimId}] ${u.reasons.join(", ")}: ${truncate(u.text, 120)}`,
      );
    }
  }
  return lines.join("\n");
}

function truncate(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1)}…`;
}
