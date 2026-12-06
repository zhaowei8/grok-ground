import { readFile, writeFile } from "node:fs/promises";
import { PacketParseError } from "./errors.js";
import type {
  Citation,
  Claim,
  GroundPacket,
  PacketMeta,
  Source,
  UncoveredClaim,
} from "./types.js";
import { PACKET_VERSION } from "./types.js";

export async function readPacketFile(path: string): Promise<unknown> {
  const text = await readFile(path, "utf8");
  try {
    return JSON.parse(text) as unknown;
  } catch (err) {
    throw new PacketParseError(`Invalid JSON in ${path}`, { cause: err });
  }
}

export async function writePacketFile(
  path: string,
  packet: GroundPacket,
): Promise<void> {
  const body = `${JSON.stringify(packet, null, 2)}\n`;
  await writeFile(path, body, "utf8");
}

/**
 * Strict structural parse of a GroundPacket.
 * Throws PacketParseError with a clear message on bad input.
 */
export function parsePacket(raw: unknown): GroundPacket {
  if (!isRecord(raw)) {
    throw new PacketParseError("Packet must be a JSON object");
  }

  if (raw.version !== PACKET_VERSION) {
    throw new PacketParseError(
      `Unsupported packet version: ${String(raw.version)} (expected ${PACKET_VERSION})`,
    );
  }

  const question = requireString(raw, "question");
  const answer = requireString(raw, "answer");
  const model = requireString(raw, "model");
  const timestamp = requireString(raw, "timestamp");

  const claims = requireArray(raw, "claims").map((c, i) =>
    parseClaim(c, `claims[${i}]`),
  );
  const citations = requireArray(raw, "citations").map((c, i) =>
    parseCitation(c, `citations[${i}]`),
  );
  const uncoveredClaims = Array.isArray(raw.uncoveredClaims)
    ? raw.uncoveredClaims.map((u, i) =>
        parseUncovered(u, `uncoveredClaims[${i}]`),
      )
    : [];

  const packet: GroundPacket = {
    version: PACKET_VERSION,
    question,
    answer,
    claims,
    citations,
    uncoveredClaims,
    model,
    timestamp,
  };

  if (raw.sources !== undefined) {
    if (!Array.isArray(raw.sources)) {
      throw new PacketParseError("sources must be an array when present");
    }
    packet.sources = raw.sources.map((s, i) => parseSource(s, `sources[${i}]`));
  }

  if (raw.meta !== undefined) {
    packet.meta = parseMeta(raw.meta);
  }

  return packet;
}

export function createEmptyPacket(partial: {
  question: string;
  answer?: string;
  model?: string;
  claims?: Claim[];
  citations?: Citation[];
  sources?: Source[];
  meta?: PacketMeta;
}): GroundPacket {
  return {
    version: PACKET_VERSION,
    question: partial.question,
    answer: partial.answer ?? "",
    claims: partial.claims ?? [],
    citations: partial.citations ?? [],
    uncoveredClaims: [],
    model: partial.model ?? "fixture",
    timestamp: new Date().toISOString(),
    ...(partial.sources ? { sources: partial.sources } : {}),
    ...(partial.meta ? { meta: partial.meta } : {}),
  };
}

function parseClaim(raw: unknown, path: string): Claim {
  if (!isRecord(raw)) throw new PacketParseError(`${path} must be an object`);
  const id = requireString(raw, "id", path);
  const text = requireString(raw, "text", path);
  const citationIds = requireArray(raw, "citationIds", path).map((v, i) => {
    if (typeof v !== "string" || !v) {
      throw new PacketParseError(`${path}.citationIds[${i}] must be a string`);
    }
    return v;
  });
  return { id, text, citationIds };
}

function parseCitation(raw: unknown, path: string): Citation {
  if (!isRecord(raw)) throw new PacketParseError(`${path} must be an object`);
  const id = requireString(raw, "id", path);
  const quote = requireString(raw, "quote", path);
  const origin = parseOrigin(raw.origin, path);

  const citation: Citation = { id, quote, origin };
  if (typeof raw.url === "string") citation.url = raw.url;
  if (typeof raw.sourceId === "string") citation.sourceId = raw.sourceId;
  if (typeof raw.locator === "string") citation.locator = raw.locator;
  return citation;
}

function parseUncovered(raw: unknown, path: string): UncoveredClaim {
  if (!isRecord(raw)) throw new PacketParseError(`${path} must be an object`);
  const claimId = requireString(raw, "claimId", path);
  const text = requireString(raw, "text", path);
  const reasons = requireArray(raw, "reasons", path).map((r, i) => {
    if (typeof r !== "string") {
      throw new PacketParseError(`${path}.reasons[${i}] must be a string`);
    }
    return r as UncoveredClaim["reasons"][number];
  });
  return { claimId, text, reasons };
}

function parseSource(raw: unknown, path: string): Source {
  if (!isRecord(raw)) throw new PacketParseError(`${path} must be an object`);
  const id = requireString(raw, "id", path);
  const text = requireString(raw, "text", path);
  const source: Source = { id, text };
  if (typeof raw.url === "string") source.url = raw.url;
  if (typeof raw.title === "string") source.title = raw.title;
  return source;
}

function parseMeta(raw: unknown): PacketMeta {
  if (!isRecord(raw)) throw new PacketParseError("meta must be an object");
  const meta: PacketMeta = {};
  if (typeof raw.requestId === "string") meta.requestId = raw.requestId;
  if (typeof raw.webSearch === "boolean") meta.webSearch = raw.webSearch;
  if (typeof raw.reasoningEffort === "string") {
    meta.reasoningEffort = raw.reasoningEffort;
  }
  if (Array.isArray(raw.apiCitations)) {
    meta.apiCitations = raw.apiCitations.filter(
      (u): u is string => typeof u === "string",
    );
  }
  return meta;
}

function parseOrigin(
  value: unknown,
  path: string,
): Citation["origin"] {
  const allowed = new Set([
    "model",
    "api_annotation",
    "provided_source",
    "web_search",
  ]);
  if (typeof value === "string" && allowed.has(value)) {
    return value as Citation["origin"];
  }
  // Fixtures / older packets may omit origin; default to model.
  if (value === undefined) return "model";
  throw new PacketParseError(
    `${path}.origin must be one of model|api_annotation|provided_source|web_search`,
  );
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function requireString(
  obj: Record<string, unknown>,
  key: string,
  path?: string,
): string {
  const v = obj[key];
  if (typeof v !== "string") {
    const where = path ? `${path}.${key}` : key;
    throw new PacketParseError(`${where} must be a string`);
  }
  return v;
}

function requireArray(
  obj: Record<string, unknown>,
  key: string,
  path?: string,
): unknown[] {
  const v = obj[key];
  if (!Array.isArray(v)) {
    const where = path ? `${path}.${key}` : key;
    throw new PacketParseError(`${where} must be an array`);
  }
  return v;
}
