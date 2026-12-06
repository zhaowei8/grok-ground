/**
 * Public packet and source types for grok-ground.
 */

/** A user-supplied or fetched evidence document. */
export interface Source {
  /** Stable id used in claim bindings (e.g. "src-1"). */
  id: string;
  /** Optional URL this source came from. */
  url?: string;
  /** Optional human title. */
  title?: string;
  /** Full or excerpted text used as evidence. */
  text: string;
}

/** A single factual claim extracted from the model answer. */
export interface Claim {
  /** Stable claim id within the packet (e.g. "claim-1"). */
  id: string;
  /** The factual statement. */
  text: string;
  /** Citation ids this claim depends on (packet citation.id values). */
  citationIds: string[];
}

/** A citation that can back one or more claims. */
export interface Citation {
  /** Stable citation id (e.g. "cite-1" or a source id). */
  id: string;
  /** Page or document URL when available. */
  url?: string;
  /** When the citation maps to a provided Source.id. */
  sourceId?: string;
  /** Short supporting quote or paraphrase locator. */
  quote: string;
  /** Optional extra locator (heading, paragraph, timestamp). */
  locator?: string;
  /** Origin of this citation record. */
  origin: CitationOrigin;
}

export type CitationOrigin =
  | "model"
  | "api_annotation"
  | "provided_source"
  | "web_search";

/** Structured grounded answer packet — the unit `check` validates. */
export interface GroundPacket {
  /** Schema version for forward compatibility. */
  version: 1;
  /** Original user question. */
  question: string;
  /** Final answer text (may include inline markers). */
  answer: string;
  /** Factual claims that must each bind to citations. */
  claims: Claim[];
  /** Citation pool. */
  citations: Citation[];
  /** Claims that failed alignment (populated by align / check). */
  uncoveredClaims: UncoveredClaim[];
  /** Model id used for generation (or "fixture" for offline packets). */
  model: string;
  /** ISO-8601 timestamp when the packet was produced. */
  timestamp: string;
  /** Optional sources that were supplied to the ask step. */
  sources?: Source[];
  /** Optional usage / debug metadata. */
  meta?: PacketMeta;
}

export interface UncoveredClaim {
  claimId: string;
  text: string;
  reasons: UncoveredReason[];
}

export type UncoveredReason =
  | "missing_citation"
  | "unknown_citation_id"
  | "empty_quote"
  | "weak_locator"
  | "url_required";

export interface PacketMeta {
  requestId?: string;
  apiCitations?: string[];
  webSearch?: boolean;
  reasoningEffort?: string;
}

export interface AskOptions {
  question: string;
  sources?: Source[];
  /** Fetch these URLs and attach as sources (best-effort). */
  sourceUrls?: string[];
  model?: string;
  /** Enable server-side web_search tool. */
  webSearch?: boolean;
  /** Reasoning effort passed through to the Responses API. */
  reasoningEffort?: "low" | "medium" | "high";
  /** Override default instructions. */
  instructions?: string;
}

export interface AlignOptions {
  /** Fail claims whose citations lack a non-empty quote. Default true. */
  requireQuote?: boolean;
  /** Minimum quote length (trimmed). Default 8. */
  minQuoteLength?: number;
  /** Require every citation to have a url or sourceId. Default false. */
  requireUrlOrSource?: boolean;
  /**
   * Strict mode: also require a non-empty locator on every bound citation.
   * Default false; enabled by `grok-ground check --strict`.
   */
  strict?: boolean;
}

export interface CheckResult {
  ok: boolean;
  packet: GroundPacket;
  uncoveredClaims: UncoveredClaim[];
  summary: string;
}

/** Minimal surface we need from a Grok Responses call (for fakes). */
export interface GroundedModelOutput {
  answer: string;
  claims: Array<{
    id: string;
    text: string;
    citationIds: string[];
  }>;
  citations: Array<{
    id: string;
    url?: string;
    sourceId?: string;
    quote: string;
    locator?: string;
  }>;
}

export interface GrokGroundClient {
  askGrounded(input: {
    question: string;
    sources: Source[];
    model: string;
    webSearch: boolean;
    reasoningEffort?: "low" | "medium" | "high";
    instructions?: string;
  }): Promise<{
    output: GroundedModelOutput;
    model: string;
    apiCitations: string[];
    requestId?: string;
  }>;
}

export const DEFAULT_MODEL = "grok-4.7" as const;
export const PACKET_VERSION = 1 as const;
