#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { ask } from "./ask.js";
import { checkPacketFile, formatCheckReport } from "./check.js";
import { CheckFailedError, GrokGroundError } from "./errors.js";
import { writePacketFile } from "./packet.js";
import type { Source } from "./types.js";
import { DEFAULT_MODEL } from "./types.js";

const VERSION = "0.1.0";

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;

  if (!command || command === "help" || command === "--help" || command === "-h") {
    printHelp();
    return 0;
  }
  if (command === "version" || command === "--version" || command === "-V") {
    console.log(VERSION);
    return 0;
  }

  try {
    if (command === "check") return await runCheck(rest);
    if (command === "ask") return await runAsk(rest);
    console.error(`Unknown command: ${command}`);
    printHelp();
    return 2;
  } catch (err) {
    if (err instanceof CheckFailedError) {
      console.error(err.message);
      return 1;
    }
    if (err instanceof GrokGroundError) {
      console.error(`${err.code}: ${err.message}`);
      return err.code === "CHECK_FAILED" ? 1 : 2;
    }
    console.error(err instanceof Error ? err.message : String(err));
    return 2;
  }
}

async function runCheck(args: string[]): Promise<number> {
  const { positional, flags } = parseArgs(args);
  const file = positional[0];
  if (!file) {
    throw new GrokGroundError("CONFIG", "Usage: grok-ground check <packet.json> [--strict]");
  }
  const strict = Boolean(flags.strict);
  const result = await checkPacketFile(file, {
    strict,
    throwOnFail: false,
  });
  console.log(formatCheckReport(result));
  return result.ok ? 0 : 1;
}

async function runAsk(args: string[]): Promise<number> {
  const { positional, flags } = parseArgs(args);
  const question = positional[0] ?? (typeof flags.question === "string" ? flags.question : undefined);
  if (!question) {
    throw new GrokGroundError(
      "CONFIG",
      'Usage: grok-ground ask "question" [--source url] [--sources-file path] [--out packet.json] [--web] [--model id]',
    );
  }

  const sourceUrls = multi(flags.source);
  const sources = flags["sources-file"]
    ? await loadSourcesFile(String(flags["sources-file"]))
    : undefined;
  const out = typeof flags.out === "string" ? flags.out : "packet.json";
  const model = typeof flags.model === "string" ? flags.model : DEFAULT_MODEL;
  const webSearch = Boolean(flags.web);

  const packet = await ask({
    question,
    ...(sources ? { sources } : {}),
    ...(sourceUrls.length > 0 ? { sourceUrls } : {}),
    model,
    webSearch,
  });

  await writePacketFile(out, packet);
  console.log(`Wrote ${out}`);
  console.log(
    `claims=${packet.claims.length} citations=${packet.citations.length} uncovered=${packet.uncoveredClaims.length}`,
  );
  if (packet.uncoveredClaims.length > 0) {
    console.error(
      "Warning: packet has uncovered claims. Run `grok-ground check` for details.",
    );
    return 1;
  }
  return 0;
}

async function loadSourcesFile(path: string): Promise<Source[]> {
  const raw = JSON.parse(await readFile(path, "utf8")) as unknown;
  if (!Array.isArray(raw)) {
    throw new GrokGroundError("CONFIG", "sources file must be a JSON array");
  }
  return raw as Source[];
}

function parseArgs(args: string[]): {
  positional: string[];
  flags: Record<string, string | boolean | string[]>;
} {
  const positional: string[] = [];
  const flags: Record<string, string | boolean | string[]> = {};

  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === "--") {
      positional.push(...args.slice(i + 1));
      break;
    }
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq !== -1) {
        const key = a.slice(2, eq);
        const val = a.slice(eq + 1);
        appendFlag(flags, key, val);
        continue;
      }
      const key = a.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith("-")) {
        appendFlag(flags, key, next);
        i += 1;
      } else {
        flags[key] = true;
      }
      continue;
    }
    if (a.startsWith("-") && a.length === 2) {
      // ignore short unknowns except we don't define any yet
      flags[a.slice(1)] = true;
      continue;
    }
    positional.push(a);
  }

  return { positional, flags };
}

function appendFlag(
  flags: Record<string, string | boolean | string[]>,
  key: string,
  value: string,
): void {
  const existing = flags[key];
  if (existing === undefined) {
    flags[key] = value;
  } else if (Array.isArray(existing)) {
    existing.push(value);
  } else if (typeof existing === "string") {
    flags[key] = [existing, value];
  } else {
    flags[key] = value;
  }
}

function multi(value: string | boolean | string[] | undefined): string[] {
  if (value === undefined || typeof value === "boolean") return [];
  return Array.isArray(value) ? value : [value];
}

function printHelp(): void {
  console.log(`grok-ground ${VERSION}

Ground Grok answers in citations. Every factual claim must bind to a source.

Usage:
  grok-ground ask "question" [options]
  grok-ground check <packet.json> [--strict]
  grok-ground version

Ask options:
  --source <url>          Fetch a URL and attach as evidence (repeatable)
  --sources-file <path>   JSON array of { id, text, url?, title? }
  --out <path>            Write packet JSON (default: packet.json)
  --model <id>            Model id (default: ${DEFAULT_MODEL})
  --web                   Enable server-side web_search tool

Check options:
  --strict                Also require a non-empty locator on bound citations

Environment:
  XAI_API_KEY or GROK_API_KEY   Required for ask (not for check)

Exit codes:
  0  success / all claims covered
  1  uncovered claims (check) or ask produced uncovered claims
  2  usage / config / unexpected error
`);
}

const isDirect =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirect) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      console.error(err);
      process.exit(2);
    },
  );
}

export { main };
