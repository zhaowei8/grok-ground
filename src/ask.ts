import { realignPacket } from "./align.js";
import { createLiveClient, toPacketCitations } from "./client.js";
import { ConfigError } from "./errors.js";
import type {
  AskOptions,
  GroundPacket,
  GrokGroundClient,
  Source,
} from "./types.js";
import { DEFAULT_MODEL } from "./types.js";

export interface AskDeps {
  client?: GrokGroundClient;
  /** Optional URL fetcher for --source URLs (injectable in tests). */
  fetchText?: (url: string) => Promise<string>;
}

/**
 * Run a grounded ask: resolve sources, call Grok, build + align a packet.
 */
export async function ask(
  options: AskOptions,
  deps: AskDeps = {},
): Promise<GroundPacket> {
  const sources = await resolveSources(options, deps.fetchText);
  const client = deps.client ?? createLiveClient();
  const model = options.model ?? DEFAULT_MODEL;

  const result = await client.askGrounded({
    question: options.question,
    sources,
    model,
    webSearch: options.webSearch ?? false,
    ...(options.reasoningEffort
      ? { reasoningEffort: options.reasoningEffort }
      : {}),
    ...(options.instructions ? { instructions: options.instructions } : {}),
  });

  const citations = toPacketCitations(result.output.citations, sources);
  const packet: GroundPacket = {
    version: 1,
    question: options.question,
    answer: result.output.answer,
    claims: result.output.claims,
    citations,
    uncoveredClaims: [],
    model: result.model,
    timestamp: new Date().toISOString(),
    ...(sources.length > 0 ? { sources } : {}),
    meta: {
      ...(result.requestId ? { requestId: result.requestId } : {}),
      ...(result.apiCitations.length > 0
        ? { apiCitations: result.apiCitations }
        : {}),
      webSearch: options.webSearch ?? false,
      ...(options.reasoningEffort
        ? { reasoningEffort: options.reasoningEffort }
        : {}),
    },
  };

  return realignPacket(packet);
}

async function resolveSources(
  options: AskOptions,
  fetchText?: (url: string) => Promise<string>,
): Promise<Source[]> {
  const sources: Source[] = [...(options.sources ?? [])];
  const urls = options.sourceUrls ?? [];
  if (urls.length === 0) return sources;

  const fetcher = fetchText ?? defaultFetchText;
  let i = 0;
  for (const url of urls) {
    i += 1;
    const id = `url-${i}`;
    try {
      const text = await fetcher(url);
      sources.push({ id, url, text: truncate(text, 50_000) });
    } catch (err) {
      throw new ConfigError(
        `Failed to fetch source ${url}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
  return sources;
}

async function defaultFetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { Accept: "text/plain, text/html, application/json, */*" },
    redirect: "follow",
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  const contentType = res.headers.get("content-type") ?? "";
  const body = await res.text();
  if (contentType.includes("html")) {
    return stripHtml(body);
  }
  return body;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}\n…[truncated]`;
}
