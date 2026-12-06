/**
 * JSON Schema passed to the Responses API structured-output format.
 * Kept as a plain object so it can be sent without a Zod runtime dependency.
 */

export const GROUNDED_ANSWER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["answer", "claims", "citations"],
  properties: {
    answer: {
      type: "string",
      description: "Complete answer to the user question.",
    },
    claims: {
      type: "array",
      description:
        "Every factual claim in the answer. Opinions and instructions may be omitted.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "text", "citationIds"],
        properties: {
          id: {
            type: "string",
            description: 'Stable id such as "claim-1".',
          },
          text: {
            type: "string",
            description: "The factual statement, self-contained.",
          },
          citationIds: {
            type: "array",
            items: { type: "string" },
            description: "Ids of citations that support this claim.",
          },
        },
      },
    },
    citations: {
      type: "array",
      description: "Citation pool. Prefer provided source ids when applicable.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "quote"],
        properties: {
          id: {
            type: "string",
            description: 'Stable id such as "cite-1" or a provided source id.',
          },
          url: {
            type: "string",
            description: "Source URL when known.",
          },
          sourceId: {
            type: "string",
            description: "Id of a provided source document, when applicable.",
          },
          quote: {
            type: "string",
            description: "Short quote or precise paraphrase from the source.",
          },
          locator: {
            type: "string",
            description: "Optional heading, paragraph, or section locator.",
          },
        },
      },
    },
  },
} as const;

export const DEFAULT_INSTRUCTIONS = `You are a careful research assistant. Answer the question using only the provided sources and any tools you are given.

Rules:
1. Split the answer into discrete factual claims.
2. Every factual claim MUST list one or more citationIds.
3. Prefer citing provided source ids (sourceId / citation id matching the source id).
4. Each citation needs a short supporting quote taken from the evidence.
5. If evidence is insufficient for a claim, do not make the claim.
6. Do not invent URLs or quotes.`;
