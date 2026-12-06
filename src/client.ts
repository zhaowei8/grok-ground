import { Grok, isMessage, type ModelResponse, type UrlCitation } from "@grok/sdk";
import { webSearch } from "@grok/sdk/tools";
import { ConfigError, GrokGroundError } from "./errors.js";
import { DEFAULT_INSTRUCTIONS, GROUNDED_ANSWER_SCHEMA } from "./schema.js";
import type {
  Citation,
  GroundedModelOutput,
  GrokGroundClient,
  Source,
} from "./types.js";
import { DEFAULT_MODEL } from "./types.js";

export interface LiveClientOptions {
  /** Explicit API key. Falls back to XAI_API_KEY / GROK_API_KEY. */
  apiKey?: string;
  /** Override API base URL (default from SDK: https://api.x.ai/v1). */
  baseURL?: string;
}

/**
 * Thin wrapper over the official `@grok/sdk` Responses API.
 * Uses structured JSON output for claim/citation packets and optionally
 * server-side web_search. Inline URL citations from annotations are merged in.
 */
export function createLiveClient(
  options: LiveClientOptions = {},
): GrokGroundClient {
  const apiKey = options.apiKey ?? readApiKey();
  if (!apiKey) {
    throw new ConfigError(
      "Missing API key. Set XAI_API_KEY or GROK_API_KEY, or pass apiKey.",
    );
  }

  const clientOptions: { apiKey: string; baseURL?: string } = { apiKey };
  if (options.baseURL) clientOptions.baseURL = options.baseURL;

  const grok = new Grok(clientOptions);

  return {
    async askGrounded(input) {
      const model = input.model || DEFAULT_MODEL;
      const tools = input.webSearch ? [webSearch()] : undefined;
      const instructions = input.instructions ?? DEFAULT_INSTRUCTIONS;
      const userContent = buildUserContent(input.question, input.sources);

      try {
        const createBody = {
          model,
          instructions,
          input: userContent,
          stream: false as const,
          text: {
            format: {
              type: "json_schema" as const,
              name: "grounded_answer",
              schema: GROUNDED_ANSWER_SCHEMA as unknown as Record<string, unknown>,
            },
          },
          ...(tools ? { tools } : {}),
          ...(input.reasoningEffort
            ? { reasoning: { effort: input.reasoningEffort } }
            : {}),
        };

        const response = await grok.responses.create(createBody);
        const parsed = normalizeOutput(response.toJson());
        const apiCitations = collectApiCitations(response);
        const merged = mergeApiCitations(parsed, apiCitations);
        const requestId = response.http?.requestId ?? undefined;

        return {
          output: merged,
          model,
          apiCitations: apiCitations.map((c) => c.url),
          ...(requestId ? { requestId } : {}),
        };
      } catch (err) {
        if (err instanceof GrokGroundError) throw err;
        throw new GrokGroundError(
          "ASK_FAILED",
          err instanceof Error ? err.message : String(err),
          { cause: err },
        );
      }
    },
  };
}

/** Build a deterministic fake client for unit/integration tests. */
export function createFakeClient(
  handler: GrokGroundClient["askGrounded"],
): GrokGroundClient {
  return { askGrounded: handler };
}

function readApiKey(): string | undefined {
  return process.env.XAI_API_KEY || process.env.GROK_API_KEY || undefined;
}

function buildUserContent(question: string, sources: Source[]): string {
  const parts: string[] = [`Question:\n${question}`];
  if (sources.length > 0) {
    parts.push("\nProvided sources:");
    for (const s of sources) {
      const header = [
        `### source id=${s.id}`,
        s.title ? `title: ${s.title}` : undefined,
        s.url ? `url: ${s.url}` : undefined,
      ]
        .filter(Boolean)
        .join("\n");
      parts.push(`${header}\n---\n${s.text}\n---`);
    }
  } else {
    parts.push(
      "\nNo offline sources were provided. Use tools if available; otherwise answer only what you can support.",
    );
  }
  return parts.join("\n");
}

function normalizeOutput(raw: unknown): GroundedModelOutput {
  if (!isRecord(raw)) {
    throw new GrokGroundError("ASK_FAILED", "Model output was not a JSON object");
  }
  const answer = typeof raw.answer === "string" ? raw.answer : "";
  const claims = Array.isArray(raw.claims)
    ? raw.claims.map((c, i) => {
        if (!isRecord(c)) {
          throw new GrokGroundError("ASK_FAILED", `claims[${i}] invalid`);
        }
        return {
          id: String(c.id ?? `claim-${i + 1}`),
          text: String(c.text ?? ""),
          citationIds: Array.isArray(c.citationIds)
            ? c.citationIds.map(String)
            : [],
        };
      })
    : [];
  const citations = Array.isArray(raw.citations)
    ? raw.citations.map((c, i) => {
        if (!isRecord(c)) {
          throw new GrokGroundError("ASK_FAILED", `citations[${i}] invalid`);
        }
        const out: GroundedModelOutput["citations"][number] = {
          id: String(c.id ?? `cite-${i + 1}`),
          quote: String(c.quote ?? ""),
        };
        if (typeof c.url === "string") out.url = c.url;
        if (typeof c.sourceId === "string") out.sourceId = c.sourceId;
        if (typeof c.locator === "string") out.locator = c.locator;
        return out;
      })
    : [];
  return { answer, claims, citations };
}

function collectApiCitations(response: ModelResponse): UrlCitation[] {
  const found: UrlCitation[] = [];
  const seen = new Set<string>();

  for (const item of response.output) {
    if (!isMessage(item)) continue;
    for (const part of item.content ?? []) {
      if (!part || typeof part !== "object") continue;
      const annotations = (part as { annotations?: unknown }).annotations;
      if (!Array.isArray(annotations)) continue;
      for (const ann of annotations) {
        if (!isRecord(ann) || ann.type !== "url_citation") continue;
        if (typeof ann.url !== "string" || !ann.url) continue;
        if (seen.has(ann.url)) continue;
        seen.add(ann.url);
        found.push(ann as UrlCitation);
      }
    }
  }

  // Chat-compat field if present on raw / extended response.
  const rawCitations = (response as { citations?: unknown }).citations;
  if (Array.isArray(rawCitations)) {
    for (const url of rawCitations) {
      if (typeof url !== "string" || !url || seen.has(url)) continue;
      seen.add(url);
      found.push({ type: "url_citation", url });
    }
  }

  return found;
}

function mergeApiCitations(
  output: GroundedModelOutput,
  apiCitations: UrlCitation[],
): GroundedModelOutput {
  if (apiCitations.length === 0) return output;

  const existingUrls = new Set(
    output.citations.map((c) => c.url).filter((u): u is string => Boolean(u)),
  );
  const extras = apiCitations
    .filter((c) => c.url && !existingUrls.has(c.url))
    .map((c, i) => {
      const cite: GroundedModelOutput["citations"][number] = {
        id: `api-${i + 1}`,
        url: c.url,
        quote: c.title?.trim() || c.url,
      };
      if (c.title) cite.locator = c.title;
      return cite;
    });

  if (extras.length === 0) return output;
  return { ...output, citations: [...output.citations, ...extras] };
}

/** Map model output citations into packet Citation records. */
export function toPacketCitations(
  citations: GroundedModelOutput["citations"],
  sources: Source[],
): Citation[] {
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  return citations.map((c) => {
    const source = c.sourceId ? sourceById.get(c.sourceId) : undefined;
    const citation: Citation = {
      id: c.id,
      quote: c.quote,
      origin: source ? "provided_source" : c.url ? "web_search" : "model",
    };
    if (c.url) citation.url = c.url;
    else if (source?.url) citation.url = source.url;
    if (c.sourceId) citation.sourceId = c.sourceId;
    if (c.locator) citation.locator = c.locator;
    return citation;
  });
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
