export { ask, type AskDeps } from "./ask.js";
export { alignClaims, realignPacket, type AlignResult } from "./align.js";
export {
  checkPacket,
  checkPacketFile,
  formatCheckReport,
  type CheckOptions,
} from "./check.js";
export {
  createFakeClient,
  createLiveClient,
  toPacketCitations,
  type LiveClientOptions,
} from "./client.js";
export {
  CheckFailedError,
  ConfigError,
  GrokGroundError,
  PacketParseError,
} from "./errors.js";
export {
  createEmptyPacket,
  parsePacket,
  readPacketFile,
  writePacketFile,
} from "./packet.js";
export {
  DEFAULT_INSTRUCTIONS,
  GROUNDED_ANSWER_SCHEMA,
} from "./schema.js";
export type {
  AlignOptions,
  AskOptions,
  CheckResult,
  Citation,
  CitationOrigin,
  Claim,
  GroundedModelOutput,
  GroundPacket,
  GrokGroundClient,
  PacketMeta,
  Source,
  UncoveredClaim,
  UncoveredReason,
} from "./types.js";
export { DEFAULT_MODEL, PACKET_VERSION } from "./types.js";
