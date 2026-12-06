# grok-ground

**Ground Grok answers in citations — every factual claim must bind to a source, or CI fails.**

`grok-ground` is a small typed ESM library and CLI on top of the official [`@grok/sdk`](https://www.npmjs.com/package/@grok/sdk). It asks Grok a question (optionally with offline sources or web search), requires the model to emit claim↔citation structure, aligns those bindings, and gives you a `check` command that exits `1` when any factual claim is uncovered.

Built for developers and open-source maintainers who use Grok in pipelines where “looks right” is not enough.

## Why it exists

The Responses API already returns inline citations and URL annotations when tools like `web_search` run. That is necessary but not sufficient for automation:

- Not every sentence that reads as a fact is annotated.
- Provided offline docs are not the same as search hits.
- CI needs a deterministic exit code, not a paragraph of prose.

`grok-ground` adds claim-level alignment and a failing check on top of the official SDK. It does not reimplement chat, search, or structured output.

## 30-second start

```bash
npm install grok-ground
# or from this repo:
npm install
npm run build
```

Check the included fixtures (no API key):

```bash
npx grok-ground check examples/pass/packet.json   # exit 0
npx grok-ground check examples/fail/packet.json   # exit 1
```

Ask Grok and write a packet (requires `XAI_API_KEY` or `GROK_API_KEY`):

```bash
export XAI_API_KEY=...
npx grok-ground ask "What Node version does @grok/sdk require?" \
  --source https://docs.grok.com/developers/sdk/typescript \
  --out packet.json

npx grok-ground check packet.json
```

## What `check` fails on

A packet fails when any claim has:

| Reason | Meaning |
| --- | --- |
| `missing_citation` | `citationIds` is empty |
| `unknown_citation_id` | id not present in `citations[]` |
| `empty_quote` | bound citation quote missing or shorter than 8 chars (default) |
| `url_required` | only when `requireUrlOrSource` is enabled |
| `weak_locator` | only with `--strict` / `strict: true` (locator empty) |

Exit codes: `0` covered, `1` uncovered claims, `2` usage/config/parse errors.

## Packet shape

```json
{
  "version": 1,
  "question": "...",
  "answer": "...",
  "claims": [{ "id": "claim-1", "text": "...", "citationIds": ["sdk-docs"] }],
  "citations": [{
    "id": "sdk-docs",
    "url": "https://docs.grok.com/developers/sdk/typescript",
    "sourceId": "sdk-docs",
    "quote": "Node.js 22.13 or later",
    "locator": "Requirements",
    "origin": "provided_source"
  }],
  "uncoveredClaims": [],
  "model": "grok-4.7",
  "timestamp": "2026-12-07T00:00:00.000Z"
}
```

## Architecture

```mermaid
flowchart LR
  Q[Question + sources] --> A[ask via @grok/sdk]
  A --> S[Structured JSON claims/citations]
  A --> U[URL annotations / web_search]
  S --> P[GroundPacket]
  U --> P
  P --> L[alignClaims]
  L --> C["check → exit 0/1"]
```

Modules:

- `client` — thin wrapper over `Grok.responses.create` with `text.format` JSON Schema and optional `webSearch()` from `@grok/sdk/tools`
- `ask` — resolve sources (inline or fetched URLs), call the client, build a packet
- `align` — pure claim↔citation binding
- `check` / CLI `check` — CI-friendly gate
- `packet` — strict parse/serialize

Default model: `grok-4.7`. API base is the SDK default (`https://api.x.ai/v1`). Node.js **22.13+** (SDK requirement).

## Library usage

```ts
import {
  ask,
  checkPacket,
  createFakeClient,
  createLiveClient,
} from "grok-ground";

const packet = await ask({
  question: "What does the source say about Node?",
  sources: [
    {
      id: "sdk-docs",
      url: "https://docs.grok.com/developers/sdk/typescript",
      text: "Requirements: Node.js 22.13 or later.",
    },
  ],
});

const result = checkPacket(packet);
if (!result.ok) {
  console.error(result.summary);
  process.exit(1);
}
```

Inject a fake client in tests — the suite in this repo never needs a live key:

```ts
const client = createFakeClient(async () => ({
  output: {
    answer: "...",
    claims: [{ id: "claim-1", text: "...", citationIds: ["c1"] }],
    citations: [{ id: "c1", quote: "supporting quote here", url: "https://example.com" }],
  },
  model: "fixture",
  apiCitations: [],
}));
```

## CLI

```
grok-ground ask "question" [--source url] [--sources-file path] [--out packet.json] [--web] [--model id]
grok-ground check <packet.json> [--strict]
grok-ground version
```

## Configuration

| Env / flag | Purpose |
| --- | --- |
| `XAI_API_KEY` / `GROK_API_KEY` | Auth for `ask` (`XAI_API_KEY` wins if both set) |
| `--web` | Enable server-side `web_search` |
| `--model` | Override default `grok-4.7` |
| `--strict` | Require locators on bound citations |
| `GROK_GROUND_LIVE=1` | Opt-in live smoke test (off by default) |

## Testing

```bash
npm test          # vitest, fixtures + fake client
npm run typecheck
npm run build
```

Optional live smoke (not run in CI):

```bash
GROK_GROUND_LIVE=1 XAI_API_KEY=... npx vitest run test/live.smoke.test.ts
```

## GitHub Action

`.github/workflows/ci.yml` runs typecheck + tests on push/PR.

To gate a packet artifact in your own workflow:

```yaml
- name: Verify grounded packet
  run: npx grok-ground check path/to/packet.json
```

## License

MIT © Grok Ground Maintainers
