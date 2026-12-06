import type {
  AlignOptions,
  Citation,
  Claim,
  GroundPacket,
  UncoveredClaim,
  UncoveredReason,
} from "./types.js";

const DEFAULT_MIN_QUOTE = 8;

export interface AlignResult {
  uncoveredClaims: UncoveredClaim[];
  ok: boolean;
}

/**
 * Bind each claim to its citations and report any that are uncovered.
 * Pure function — safe to run offline on fixtures.
 */
export function alignClaims(
  claims: readonly Claim[],
  citations: readonly Citation[],
  options: AlignOptions = {},
): AlignResult {
  const requireQuote = options.requireQuote ?? true;
  const minQuoteLength = options.minQuoteLength ?? DEFAULT_MIN_QUOTE;
  const requireUrlOrSource = options.requireUrlOrSource ?? false;
  const strict = options.strict ?? false;

  const byId = new Map<string, Citation>();
  for (const c of citations) {
    byId.set(c.id, c);
  }

  const uncovered: UncoveredClaim[] = [];

  for (const claim of claims) {
    const reasons: UncoveredReason[] = [];

    if (!claim.citationIds || claim.citationIds.length === 0) {
      reasons.push("missing_citation");
    } else {
      for (const cid of claim.citationIds) {
        const cite = byId.get(cid);
        if (!cite) {
          reasons.push("unknown_citation_id");
          continue;
        }
        const quote = cite.quote?.trim() ?? "";
        if (requireQuote && quote.length < minQuoteLength) {
          reasons.push("empty_quote");
        }
        if (requireUrlOrSource && !cite.url && !cite.sourceId) {
          reasons.push("url_required");
        }
        if (strict) {
          const locator = cite.locator?.trim() ?? "";
          if (!locator) {
            reasons.push("weak_locator");
          }
        }
      }
    }

    if (reasons.length > 0) {
      uncovered.push({
        claimId: claim.id,
        text: claim.text,
        reasons: uniqueReasons(reasons),
      });
    }
  }

  return { uncoveredClaims: uncovered, ok: uncovered.length === 0 };
}

/** Recompute uncoveredClaims on a packet and return a new packet object. */
export function realignPacket(
  packet: GroundPacket,
  options: AlignOptions = {},
): GroundPacket {
  const { uncoveredClaims } = alignClaims(
    packet.claims,
    packet.citations,
    options,
  );
  return {
    ...packet,
    uncoveredClaims,
  };
}

function uniqueReasons(reasons: UncoveredReason[]): UncoveredReason[] {
  return [...new Set(reasons)];
}
