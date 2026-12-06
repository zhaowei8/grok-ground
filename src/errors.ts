export class GrokGroundError extends Error {
  readonly code: string;

  constructor(code: string, message: string, options?: { cause?: unknown }) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "GrokGroundError";
    this.code = code;
  }
}

export class PacketParseError extends GrokGroundError {
  constructor(message: string, options?: { cause?: unknown }) {
    super("PACKET_PARSE", message, options);
    this.name = "PacketParseError";
  }
}

export class CheckFailedError extends GrokGroundError {
  readonly uncoveredCount: number;

  constructor(summary: string, uncoveredCount: number) {
    super("CHECK_FAILED", summary);
    this.name = "CheckFailedError";
    this.uncoveredCount = uncoveredCount;
  }
}

export class ConfigError extends GrokGroundError {
  constructor(message: string) {
    super("CONFIG", message);
    this.name = "ConfigError";
  }
}
